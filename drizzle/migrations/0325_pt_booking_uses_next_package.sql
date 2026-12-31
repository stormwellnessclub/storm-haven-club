CREATE OR REPLACE FUNCTION public.book_pt_appointment(p_user_id uuid, p_format pt_format, p_starts_at timestamp with time zone, p_duration_minutes integer DEFAULT 60, p_instructor_id uuid DEFAULT NULL::uuid, p_notes text DEFAULT NULL::text, p_pass_id uuid DEFAULT NULL::uuid, p_unpaid boolean DEFAULT false, p_rate_cents integer DEFAULT 0, p_location_id uuid DEFAULT NULL::uuid, p_force boolean DEFAULT false, p_override_reason text DEFAULT NULL::text)
 RETURNS pt_appointments
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_pass public.pt_passes;
  v_appt public.pt_appointments;
  v_admin uuid := auth.uid();
  v_is_staff boolean := has_any_role(auth.uid(), ARRAY['admin'::app_role,'super_admin'::app_role,'manager'::app_role,'front_desk'::app_role]);
  v_ends_at timestamptz := p_starts_at + (p_duration_minutes || ' minutes')::interval;
  v_conflict jsonb;
  v_override boolean := false;
BEGIN
  IF NOT v_is_staff AND auth.uid() <> p_user_id THEN RAISE EXCEPTION 'Not authorized to book for this user'; END IF;
  IF NOT v_is_staff THEN
    IF COALESCE(p_force, false) THEN RAISE EXCEPTION 'Only staff can override scheduling conflicts'; END IF;
    IF NOT public.pt_is_client(auth.uid()) OR public.pt_effective_client_booking_mode(p_instructor_id) <> 'instant' THEN
      RAISE EXCEPTION 'BOOKING_CLOSED: Online PT booking is not available. Please contact the club.';
    END IF;
  END IF;
  IF EXISTS (SELECT 1 FROM public.pt_appointments a WHERE a.user_id = p_user_id AND a.starts_at = p_starts_at
      AND a.ends_at = v_ends_at AND a.status NOT IN ('cancelled','late_cancel','no_show')) THEN
    RAISE EXCEPTION 'ALREADY_BOOKED: This client is already booked for that time.';
  END IF;

  v_conflict := public.pt_check_slot(p_starts_at, v_ends_at, p_instructor_id, p_location_id, NULL, p_format, p_user_id, NULL);
  IF (v_conflict->>'has_conflict')::boolean THEN
    IF COALESCE((v_conflict->>'group_full')::boolean, false) THEN
      RAISE EXCEPTION 'GROUP_FULL: Semi-private session is full (% of %).', v_conflict->>'group_count', v_conflict->>'group_capacity';
    END IF;
    IF public.pt_slot_hard_conflict(v_conflict) THEN
      RAISE EXCEPTION 'CONFLICT: %', v_conflict::text;
    END IF;
    IF NOT COALESCE(p_force, false) THEN
      RAISE EXCEPTION 'CONFLICT: %', v_conflict::text;
    END IF;
    IF NOT has_any_role(auth.uid(), ARRAY['admin'::app_role,'super_admin'::app_role,'manager'::app_role]) THEN
      RAISE EXCEPTION 'OVERRIDE_NOT_ALLOWED: Only an admin or manager can book outside availability.';
    END IF;
    IF NULLIF(btrim(coalesce(p_override_reason,'')), '') IS NULL THEN
      RAISE EXCEPTION 'OVERRIDE_REASON_REQUIRED: Add a reason to book outside availability.';
    END IF;
    v_override := true;
  END IF;

  IF p_unpaid THEN
    IF NOT v_is_staff THEN RAISE EXCEPTION 'Only staff can book an unpaid session'; END IF;
    INSERT INTO public.pt_appointments (user_id, pass_id, usage_id, instructor_id, location_id, format,
      starts_at, ends_at, duration_minutes, notes, booked_by_admin_id, payment_status, amount_due_cents)
    VALUES (p_user_id, NULL, NULL, p_instructor_id, p_location_id, p_format, p_starts_at, v_ends_at,
      p_duration_minutes, p_notes, v_admin, 'unpaid', GREATEST(COALESCE(p_rate_cents, 0), 0))
    RETURNING * INTO v_appt;
  ELSE
    IF p_pass_id IS NOT NULL THEN
      SELECT * INTO v_pass FROM public.pt_passes WHERE id = p_pass_id AND user_id = p_user_id AND status = 'active'
         AND expires_at >= (now() AT TIME ZONE 'America/Detroit')::date FOR UPDATE;
    ELSE
      SELECT * INTO v_pass FROM public.pt_passes WHERE user_id = p_user_id AND format = p_format AND status = 'active'
         AND expires_at >= (now() AT TIME ZONE 'America/Detroit')::date
         AND sessions_remaining - public.pt_pass_reserved_count(id) > 0
       ORDER BY expires_at ASC, created_at ASC LIMIT 1 FOR UPDATE;
    END IF;

    -- The chosen package is valid but every remaining session is already held by upcoming
    -- appointments: use the client's next package of the same type instead of refusing.
    IF p_pass_id IS NOT NULL AND v_pass.id IS NOT NULL
       AND v_pass.sessions_remaining - public.pt_pass_reserved_count(v_pass.id) <= 0 THEN
      SELECT * INTO v_pass FROM public.pt_passes WHERE user_id = p_user_id AND format = v_pass.format AND status = 'active'
         AND expires_at >= (now() AT TIME ZONE 'America/Detroit')::date
         AND sessions_remaining - public.pt_pass_reserved_count(id) > 0
       ORDER BY expires_at ASC, created_at ASC LIMIT 1 FOR UPDATE;
    END IF;

    IF v_pass.id IS NULL OR v_pass.sessions_remaining - public.pt_pass_reserved_count(v_pass.id) <= 0 THEN
      RAISE EXCEPTION 'NO_SESSIONS: This customer has no % sessions available to book. Sell a pack first.', p_format;
    END IF;

    INSERT INTO public.pt_appointments (user_id, pass_id, usage_id, instructor_id, location_id, format,
      starts_at, ends_at, duration_minutes, notes, booked_by_admin_id, payment_status,
      package_deducted, reservation_state, reserved_at)
    VALUES (p_user_id, v_pass.id, NULL, p_instructor_id, p_location_id, p_format, p_starts_at, v_ends_at,
      p_duration_minutes, p_notes, CASE WHEN v_is_staff THEN v_admin END, 'pass', false, 'reserved', now())
    RETURNING * INTO v_appt;

    PERFORM public.pt_apply_session_delta(v_pass.id, 0, 'session_reserved', 'Session reserved for booked appointment',
      v_appt.id, 'appt_reserve:' || v_appt.id::text, NULL, CASE WHEN v_is_staff THEN v_admin END, p_starts_at);
  END IF;

  IF v_override THEN
    UPDATE public.pt_appointments SET availability_override_reason = btrim(p_override_reason),
      availability_override_by = v_admin, availability_override_at = now(), availability_override_detail = v_conflict
     WHERE id = v_appt.id RETURNING * INTO v_appt;
  END IF;
  RETURN v_appt;
END $function$;
