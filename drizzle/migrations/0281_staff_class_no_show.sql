CREATE OR REPLACE FUNCTION public._staff_set_class_booking_attendance_impl(_booking_id uuid, _status text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  b public.class_bookings;
BEGIN
  IF _status NOT IN ('checked_in', 'no_show', 'registered') THEN
    RAISE EXCEPTION 'Unknown attendance status %', _status USING ERRCODE = '22023';
  END IF;
  SELECT * INTO b FROM public.class_bookings WHERE id = _booking_id FOR UPDATE;
  IF b.id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Booking not found');
  END IF;
  IF b.status = 'cancelled' THEN
    RETURN jsonb_build_object('success', false, 'error', 'This booking was cancelled');
  END IF;

  IF _status = 'checked_in' THEN
    UPDATE public.class_bookings
       SET status = 'completed', checked_in_at = COALESCE(checked_in_at, now())
     WHERE id = _booking_id;
  ELSIF _status = 'no_show' THEN
    UPDATE public.class_bookings
       SET status = 'no_show', checked_in_at = NULL
     WHERE id = _booking_id;
  ELSE
    UPDATE public.class_bookings
       SET status = 'confirmed', checked_in_at = NULL
     WHERE id = _booking_id;
  END IF;

  RETURN jsonb_build_object('success', true, 'status', _status);
END;
$fn$;

REVOKE ALL ON FUNCTION public._staff_set_class_booking_attendance_impl(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._staff_set_class_booking_attendance_impl(uuid, text) TO service_role;

CREATE OR REPLACE FUNCTION public.staff_set_class_booking_attendance(_booking_id uuid, _status text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;
  IF NOT (
    public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager','front_desk']::app_role[])
    OR (
      public.has_role(auth.uid(), 'class_instructor'::app_role)
      AND EXISTS (
        SELECT 1
          FROM public.class_bookings cb
          JOIN public.class_sessions cs ON cs.id = cb.session_id
          JOIN public.instructors i ON i.id = cs.instructor_id
         WHERE cb.id = _booking_id AND i.user_id = auth.uid()
      )
    )
  ) THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;
  RETURN public._staff_set_class_booking_attendance_impl(_booking_id, _status);
END;
$fn$;

REVOKE ALL ON FUNCTION public.staff_set_class_booking_attendance(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.staff_set_class_booking_attendance(uuid, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.kiosk_class_roster_impl(p_session_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_result jsonb;
  v_class_type_id uuid;
  v_class_type_name text;
  v_class_ended boolean := false;
  v_milestones int[] := ARRAY[1,5,10,25,50,100,200,500];
BEGIN
  SELECT cs.class_type_id, ct.name,
         ((cs.session_date + COALESCE(cs.end_time, cs.start_time)) AT TIME ZONE 'America/Detroit') <= now()
    INTO v_class_type_id, v_class_type_name, v_class_ended
  FROM class_sessions cs
  JOIN class_types ct ON ct.id = cs.class_type_id
  WHERE cs.id = p_session_id;

  SELECT coalesce(jsonb_agg(row_to_json(r.*) ORDER BY r.name), '[]'::jsonb)
  INTO v_result
  FROM (
    SELECT
      cb.id AS booking_id,
      COALESCE(
        NULLIF(TRIM(COALESCE(m.first_name, '') || ' ' || COALESCE(m.last_name, '')), ''),
        NULLIF(TRIM(COALESCE(p.first_name, '') || ' ' || COALESCE(p.last_name, '')), ''),
        NULLIF(TRIM(COALESCE(nmp.first_name, '') || ' ' || COALESCE(nmp.last_name, '')), ''),
        NULLIF(cb.walk_in_name, ''),
        CASE
          WHEN cb.walk_in_email IS NOT NULL AND cb.walk_in_email <> '' THEN 'Guest – ' || cb.walk_in_email
          WHEN p.email IS NOT NULL AND p.email <> '' THEN 'Guest – ' || p.email
          WHEN nmp.email IS NOT NULL AND nmp.email <> '' THEN 'Guest – ' || nmp.email
          ELSE 'Unknown'
        END
      ) AS name,
      cb.status,
      cb.checked_in_at,
      COALESCE(cb.is_admin_hold, false) AS is_admin_hold,
      COALESCE(v_class_ended, false) AS class_ended,
      m.photo_url AS photo_url,
      v_class_type_name AS class_type_name,
      (
        SELECT COUNT(*)::int
        FROM class_bookings pcb
        JOIN class_sessions pcs ON pcs.id = pcb.session_id
        WHERE (pcb.status = 'completed' OR pcb.checked_in_at IS NOT NULL)
          AND pcb.id <> cb.id
          AND pcs.class_type_id = v_class_type_id
          AND (
            (cb.member_id IS NOT NULL AND pcb.member_id = cb.member_id)
            OR (cb.member_id IS NULL AND cb.user_id IS NOT NULL AND pcb.user_id = cb.user_id)
          )
      ) AS prior_in_type,
      (
        SELECT COUNT(*)::int
        FROM class_bookings tcb
        WHERE (tcb.status = 'completed' OR tcb.checked_in_at IS NOT NULL)
          AND tcb.id <> cb.id
          AND (
            (cb.member_id IS NOT NULL AND tcb.member_id = cb.member_id)
            OR (cb.member_id IS NULL AND cb.user_id IS NOT NULL AND tcb.user_id = cb.user_id)
          )
      ) AS prior_total
    FROM class_bookings cb
    LEFT JOIN members m ON m.id = cb.member_id
    LEFT JOIN profiles p ON p.user_id = cb.user_id
    LEFT JOIN non_member_profiles nmp ON nmp.user_id = cb.user_id
    WHERE cb.session_id = p_session_id
      AND cb.status IN ('confirmed', 'completed', 'no_show')
  ) r;

  SELECT coalesce(jsonb_agg(
    elem
    || jsonb_build_object(
      'is_first_in_type', ((elem->>'prior_in_type')::int = 0),
      'is_first_visit',   ((elem->>'prior_total')::int = 0),
      'total_classes',    ((elem->>'prior_total')::int + 1),
      'milestone_hit',    (((elem->>'prior_total')::int + 1) = ANY(v_milestones)),
      'next_milestone', (
        SELECT MIN(mv) FROM unnest(v_milestones) AS mv
        WHERE mv > (elem->>'prior_total')::int
      )
    )
  ), '[]'::jsonb)
  INTO v_result
  FROM jsonb_array_elements(v_result) AS elem;

  RETURN v_result;
END;
$function$;

ALTER TABLE public.instructor_pay_items ADD COLUMN IF NOT EXISTS no_show_count integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.refresh_instructor_pay_period(_period_id uuid)
 RETURNS instructor_pay_periods
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  p public.instructor_pay_periods;
BEGIN
  IF NOT (coalesce(auth.jwt()->>'role', 'service_role') = 'service_role' OR public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager']::app_role[])) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO p FROM public.instructor_pay_periods WHERE id = _period_id;
  IF p.id IS NULL THEN RAISE EXCEPTION 'Pay period not found'; END IF;
  IF p.status = 'paid' THEN RETURN p; END IF;

  DELETE FROM public.instructor_pay_items
   WHERE period_id = p.id AND is_manual = false;

  INSERT INTO public.instructor_pay_items
    (period_id, instructor_id, session_id, item_date, start_time, description,
     attendance_count, no_show_count, rate, amount, is_paid_class)
  SELECT p.id, p.instructor_id, s.id, s.session_date, s.start_time,
         COALESCE(ct.name, 'Class'),
         att.checked_in,
         att.no_shows,
         CASE WHEN att.earned THEN p.rate_per_class ELSE 0 END,
         CASE WHEN att.earned THEN p.rate_per_class ELSE 0 END,
         att.earned
    FROM public.class_sessions s
    LEFT JOIN public.class_types ct ON ct.id = s.class_type_id
    CROSS JOIN LATERAL (
      SELECT COUNT(*) > 0 AND (s.session_date + s.start_time) AT TIME ZONE 'America/Detroit' <= now() AS earned,
             COUNT(*) FILTER (WHERE (b.checked_in_at IS NOT NULL OR b.status = 'completed') AND b.status <> 'no_show')::int AS checked_in,
             COUNT(*) FILTER (WHERE b.status = 'no_show')::int AS no_shows
        FROM public.class_bookings b
       WHERE b.session_id = s.id
         AND b.status <> 'cancelled'
         AND COALESCE(b.is_admin_hold, false) = false
    ) att
   WHERE s.instructor_id = p.instructor_id
     AND s.is_cancelled = false
     AND s.session_date BETWEEN p.start_date AND p.end_date
  ON CONFLICT DO NOTHING; -- a hand-entered line for the same class wins

  UPDATE public.instructor_pay_periods
     SET total_amount = COALESCE((SELECT SUM(amount) FROM public.instructor_pay_items WHERE period_id = p.id), 0),
         updated_at = now()
   WHERE id = p.id
  RETURNING * INTO p;

  RETURN p;
END;
$function$;