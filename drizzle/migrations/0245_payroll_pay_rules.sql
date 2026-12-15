-- Payroll accuracy: pay rules confirmed by the owner on 2026-12-15.
--   * Class instructors are paid when at least one real client was booked and did
--     not cancel (a no-show still counts). Admin holds never count.
--   * Trainers are paid only for hours a client actually attended.
--   * Therapists are paid by the minute (massage rate + turnover rate). Cash tips
--     are already in their hands; card, Clover and other tips are owed.
-- Also closes two club-wide totals that any signed-in account could read.

-- 1. Therapist rates ----------------------------------------------------------
ALTER TABLE public.payroll_pay_settings
  ADD COLUMN IF NOT EXISTS spa_service_rate numeric(10,2) CHECK (spa_service_rate >= 0),
  ADD COLUMN IF NOT EXISTS spa_turnover_rate numeric(10,2) CHECK (spa_turnover_rate >= 0);

-- 2. Payroll sources ----------------------------------------------------------
-- Shifts are returned from the Monday of the first week so overtime is counted
-- over the whole Mon-Sun week; rows before the period have in_period = false and
-- are never paid again. Names are matched on profiles.user_id (the login id);
-- profiles.id is a different value, which left everyone showing as "Staff".
CREATE OR REPLACE FUNCTION public.admin_payroll_sources(_start date, _end date)
RETURNS TABLE(person_key text, person_name text, source text, detail jsonb)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_any_role(auth.uid(), ARRAY['super_admin','admin']::app_role[]) THEN RAISE EXCEPTION 'Not authorized'; END IF;
  RETURN QUERY
  SELECT 'user:'||c.staff_user_id, COALESCE(NULLIF(TRIM(p.first_name||' '||COALESCE(p.last_name,'')),''), p.email, 'Staff'),
         'shift'::text, jsonb_build_object('id',c.id,'department',c.department,'clock_in_at',c.clock_in_at,'clock_out_at',c.clock_out_at,'auto_closed',c.auto_closed,'admin_adjusted',c.admin_adjusted,
           'in_period',(c.clock_in_at AT TIME ZONE 'America/Detroit')::date >= _start,
           'hourly_rate',(SELECT r.hourly_rate FROM public.staff_pay_rates r WHERE r.person_key = c.staff_user_id::text))
  FROM public.staff_shift_clocks c LEFT JOIN public.profiles p ON p.user_id = c.staff_user_id
  WHERE (c.clock_in_at AT TIME ZONE 'America/Detroit')::date BETWEEN date_trunc('week', _start::timestamp)::date AND _end
  UNION ALL
  SELECT 'therapist:'||t.id, t.full_name, 'spa'::text,
         jsonb_build_object('id',sa.id,'date',sa.appointment_date,'service',sa.service_name,
           'minutes',sa.duration_minutes,'turnover_minutes',COALESCE(sa.cleanup_minutes,15),
           'tip',COALESCE(sa.tip_amount,0),'tip_method',sa.tip_payment_method,'payment_method',sa.payment_method,
           'price',COALESCE(sa.service_price,0))
  FROM public.spa_appointments sa JOIN public.spa_therapists t ON t.id = sa.staff_id
  WHERE sa.status='completed' AND sa.appointment_date BETWEEN _start AND _end
  UNION ALL
  SELECT 'instructor:'||i.id, TRIM(i.first_name||' '||COALESCE(i.last_name,'')), 'pt'::text,
         jsonb_build_object('id',a.id,'starts_at',a.starts_at,
           'client',COALESCE(NULLIF(TRIM(cp.first_name||' '||COALESCE(cp.last_name,'')),''), cp.email, 'Client'),
           'attendance',CASE
             WHEN a.status = 'no_show' THEN 'no_show'
             WHEN a.checked_in_at IS NOT NULL OR a.started_at IS NOT NULL OR a.completed_by IS NOT NULL THEN 'attended'
             ELSE 'unconfirmed' END)
  FROM public.pt_appointments a JOIN public.instructors i ON i.id = a.instructor_id
  LEFT JOIN public.profiles cp ON cp.user_id = a.user_id
  WHERE a.status IN ('completed','no_show') AND (a.starts_at AT TIME ZONE 'America/Detroit')::date BETWEEN _start AND _end
  UNION ALL
  SELECT 'instructor:'||i.id, TRIM(i.first_name||' '||COALESCE(i.last_name,'')), 'class'::text,
         jsonb_build_object('id',x.id,'session_id',x.session_id,'date',x.item_date,'description',x.description,
           'amount',COALESCE(x.amount,0),'is_paid_class',x.is_paid_class,'already_paid',pp.status = 'paid')
  FROM public.instructor_pay_items x
  JOIN public.instructor_pay_periods pp ON pp.id = x.period_id
  JOIN public.instructors i ON i.id = x.instructor_id
  WHERE x.item_date BETWEEN _start AND _end;
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_payroll_sources(date,date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_payroll_sources(date,date) TO authenticated;

-- 3. Class pay ----------------------------------------------------------------
-- attendance_count stays the number checked in; pay depends on real bookings and
-- only once the class has started, since bookings exist before the class does.
CREATE OR REPLACE FUNCTION public.refresh_instructor_pay_period(_period_id uuid)
RETURNS public.instructor_pay_periods
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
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
     attendance_count, rate, amount, is_paid_class)
  SELECT p.id, p.instructor_id, s.id, s.session_date, s.start_time,
         COALESCE(ct.name, 'Class'),
         att.checked_in,
         CASE WHEN att.earned THEN p.rate_per_class ELSE 0 END,
         CASE WHEN att.earned THEN p.rate_per_class ELSE 0 END,
         att.earned
    FROM public.class_sessions s
    LEFT JOIN public.class_types ct ON ct.id = s.class_type_id
    CROSS JOIN LATERAL (
      SELECT COUNT(*) > 0 AND (s.session_date + s.start_time) AT TIME ZONE 'America/Detroit' <= now() AS earned,
             COUNT(*) FILTER (WHERE (b.checked_in_at IS NOT NULL OR b.status = 'completed') AND b.status <> 'no_show')::int AS checked_in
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

-- 4. Training attendance after the hour has passed ----------------------------
-- The hourly job completes past sessions, which used to lock out "no show".
-- This records what really happened. The client's session stays used either way,
-- and nothing is sent or charged.
CREATE OR REPLACE FUNCTION public.pt_set_past_attendance(p_appointment_id uuid, p_attended boolean)
RETURNS public.pt_appointments
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_appt public.pt_appointments%ROWTYPE;
BEGIN
  IF p_attended IS NULL THEN RAISE EXCEPTION 'Say whether the client came'; END IF;
  SELECT * INTO v_appt FROM public.pt_appointments WHERE id = p_appointment_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Appointment not found'; END IF;
  IF NOT public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager']::app_role[]) THEN
    RAISE EXCEPTION 'Only a manager or admin can change attendance on a past session';
  END IF;
  IF v_appt.status NOT IN ('completed','no_show') OR v_appt.starts_at > now() THEN
    RAISE EXCEPTION 'Only past sessions can be changed here';
  END IF;

  IF p_attended THEN
    UPDATE public.pt_appointments SET
      status = 'completed', completed_at = COALESCE(completed_at, ends_at, starts_at),
      checked_in_at = COALESCE(checked_in_at, starts_at), checked_in_by = COALESCE(checked_in_by, auth.uid()),
      no_show_at = NULL, no_show_consumed = false,
      cancelled_at = NULL, cancelled_by = NULL, cancel_reason = NULL,
      cancel_credit_outcome = NULL, cancel_policy_outcome = NULL, cancel_outcome_reason = NULL,
      updated_at = now()
    WHERE id = p_appointment_id RETURNING * INTO v_appt;
  ELSIF v_appt.status = 'completed' THEN
    UPDATE public.pt_appointments SET
      status = 'no_show', no_show_at = now(), no_show_consumed = COALESCE(package_deducted, false),
      checked_in_at = NULL, checked_in_by = NULL, started_at = NULL, started_by = NULL,
      completed_at = NULL, completed_by = NULL,
      cancel_outcome_reason = 'no_show', updated_at = now()
    WHERE id = p_appointment_id RETURNING * INTO v_appt;
  END IF;
  RETURN v_appt;
END $$;
REVOKE ALL ON FUNCTION public.pt_set_past_attendance(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pt_set_past_attendance(uuid, boolean) TO authenticated;

-- 5. Therapist pay sheet ------------------------------------------------------
-- Never returns what the client paid, and pay rates only reach managers and up.
-- Lists visits that still need a decision.
CREATE OR REPLACE FUNCTION public.get_therapist_payroll(_therapist_id uuid, _start_date date, _end_date date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  _therapist record;
  _settings record;
  _rows jsonb;
BEGIN
  IF NOT (public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager','spa_staff','front_desk']::app_role[])) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  SELECT id, full_name INTO _therapist FROM public.spa_therapists WHERE id = _therapist_id;
  IF _therapist.id IS NULL THEN RAISE EXCEPTION 'Therapist not found'; END IF;
  SELECT s.spa_service_rate, s.spa_turnover_rate INTO _settings
    FROM public.payroll_pay_settings s
   WHERE s.person_key = 'therapist:'||_therapist_id
     AND public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager']::app_role[]);

  SELECT COALESCE(jsonb_agg(to_jsonb(a) ORDER BY a.appointment_date, a.appointment_time), '[]'::jsonb) INTO _rows
  FROM (
    SELECT sa.id, sa.appointment_date, sa.appointment_time, sa.service_name, sa.duration_minutes,
      COALESCE(sa.cleanup_minutes, 15) AS turnover_minutes, sa.status,
      sa.tip_amount, sa.tip_payment_method, sa.payment_method,
      CASE
        WHEN sa.status = 'completed' THEN NULL
        WHEN sa.status IN ('cancelled','canceled','no_show') THEN 'cancelled_but_charged'
        ELSE 'not_checked_out' END AS review_reason,
      COALESCE(
        NULLIF(TRIM(CONCAT_WS(' ', m.first_name, m.last_name)), ''),
        NULLIF(TRIM(CONCAT_WS(' ', nmp.first_name, nmp.last_name)), ''),
        NULLIF(TRIM(CONCAT_WS(' ', p.first_name, p.last_name)), ''),
        NULLIF(TRIM(sa.guest_name), ''),
        'Walk-in') AS customer_name
    FROM public.spa_appointments sa
    LEFT JOIN public.members m ON m.id = sa.member_id
    LEFT JOIN public.non_member_profiles nmp ON nmp.user_id = sa.user_id
    LEFT JOIN public.profiles p ON p.user_id = sa.user_id
    WHERE sa.staff_id = _therapist_id
      AND sa.appointment_date BETWEEN _start_date AND _end_date
      AND (sa.status = 'completed'
        OR (sa.status IN ('cancelled','canceled','no_show') AND COALESCE(sa.amount_paid,0) > 0)
        OR (sa.status NOT IN ('completed','cancelled','canceled','no_show')
            AND sa.appointment_date < (now() AT TIME ZONE 'America/Detroit')::date))
  ) a;

  RETURN jsonb_build_object(
    'therapist_id', _therapist.id, 'therapist_name', _therapist.full_name,
    'service_rate', _settings.spa_service_rate, 'turnover_rate', _settings.spa_turnover_rate,
    'start_date', _start_date, 'end_date', _end_date,
    'appointments', (SELECT COALESCE(jsonb_agg(r), '[]'::jsonb) FROM jsonb_array_elements(_rows) r WHERE r->>'review_reason' IS NULL),
    'needs_review', (SELECT COALESCE(jsonb_agg(r), '[]'::jsonb) FROM jsonb_array_elements(_rows) r WHERE r->>'review_reason' IS NOT NULL));
END;
$function$;

-- 6. Club totals: finance staff only ------------------------------------------
CREATE OR REPLACE FUNCTION public.get_payment_metrics(
    p_start_date TIMESTAMPTZ,
    p_end_date TIMESTAMPTZ
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_result JSON;
BEGIN
    IF NOT (coalesce(auth.jwt()->>'role', 'service_role') = 'service_role' OR public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager']::app_role[])) THEN
        RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
    END IF;
    SELECT json_build_object(
        'total_attempts', COUNT(*),
        'successful_payments', COUNT(*) FILTER (WHERE status = 'succeeded'),
        'failed_payments', COUNT(*) FILTER (WHERE status = 'failed'),
        'pending_payments', COUNT(*) FILTER (WHERE status = 'pending'),
        'total_collected', COALESCE(SUM(amount) FILTER (WHERE status = 'succeeded'), 0),
        'total_failed_amount', COALESCE(SUM(amount) FILTER (WHERE status = 'failed'), 0),
        'success_rate', CASE 
            WHEN COUNT(*) > 0 THEN 
                ROUND((COUNT(*) FILTER (WHERE status = 'succeeded')::NUMERIC / COUNT(*) * 100), 2)
            ELSE 0 
        END,
        'average_payment_amount', COALESCE(ROUND(AVG(amount) FILTER (WHERE status = 'succeeded'), 2), 0),
        'retry_success_rate', CASE 
            WHEN COUNT(*) FILTER (WHERE attempt_number > 1) > 0 THEN
                ROUND((COUNT(*) FILTER (WHERE status = 'succeeded' AND attempt_number > 1)::NUMERIC / 
                       COUNT(*) FILTER (WHERE attempt_number > 1) * 100), 2)
            ELSE 0
        END
    ) INTO v_result
    FROM payment_attempts
    WHERE created_at BETWEEN p_start_date AND p_end_date;
    
    RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_subscription_health()
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_result JSON;
BEGIN
    IF NOT (coalesce(auth.jwt()->>'role', 'service_role') = 'service_role' OR public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager']::app_role[])) THEN
        RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
    END IF;
    SELECT json_build_object(
        'total_members', COUNT(*),
        'active_subscriptions', COUNT(*) FILTER (WHERE status = 'active'),
        'past_due_subscriptions', COUNT(*) FILTER (WHERE status = 'past_due'),
        'cancelled_subscriptions', COUNT(*) FILTER (WHERE status = 'cancelled'),
        'frozen_subscriptions', COUNT(*) FILTER (WHERE status = 'frozen'),
        'pending_activation', COUNT(*) FILTER (WHERE status = 'pending_activation'),
        'churn_rate_30d', (
            SELECT ROUND((COUNT(*)::NUMERIC / NULLIF((SELECT COUNT(*) FROM members WHERE created_at < now() - interval '30 days'), 0) * 100), 2)
            FROM subscription_status_history
            WHERE new_status = 'cancelled'
            AND created_at > now() - interval '30 days'
        ),
        'at_risk_members', (
            SELECT COUNT(DISTINCT member_id)
            FROM payment_attempts
            WHERE status = 'failed'
            AND created_at > now() - interval '30 days'
        ),
        'members_with_expiring_cards', (
            SELECT COUNT(DISTINCT member_id)
            FROM payment_method_updates
            WHERE event_type = 'expiring_soon'
            AND created_at > now() - interval '30 days'
        )
    ) INTO v_result
    FROM members
    WHERE stripe_subscription_id IS NOT NULL;
    
    RETURN v_result;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_payment_metrics(timestamptz, timestamptz) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_subscription_health() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_payment_metrics(timestamptz, timestamptz) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_subscription_health() TO authenticated;

-- 7. Re-figure recent class pay that has not been paid yet, using the new rule.
SELECT public.refresh_instructor_pay_period(id)
  FROM public.instructor_pay_periods
 WHERE status <> 'paid' AND end_date >= (now() AT TIME ZONE 'America/Detroit')::date - 21;
