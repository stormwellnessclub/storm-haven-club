-- 1. Club-wide reports: admins and managers only
ALTER FUNCTION public.get_subscription_health() RENAME TO _get_subscription_health_impl;
REVOKE ALL ON FUNCTION public._get_subscription_health_impl() FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.get_subscription_health() RETURNS json
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager']::app_role[]) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  RETURN public._get_subscription_health_impl();
END $$;
REVOKE ALL ON FUNCTION public.get_subscription_health() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_subscription_health() TO authenticated, service_role;

ALTER FUNCTION public.get_payment_metrics(timestamptz, timestamptz) RENAME TO _get_payment_metrics_impl;
REVOKE ALL ON FUNCTION public._get_payment_metrics_impl(timestamptz, timestamptz) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.get_payment_metrics(p_start_date timestamptz, p_end_date timestamptz) RETURNS json
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager']::app_role[]) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  RETURN public._get_payment_metrics_impl(p_start_date, p_end_date);
END $$;
REVOKE ALL ON FUNCTION public.get_payment_metrics(timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_payment_metrics(timestamptz, timestamptz) TO authenticated, service_role;

-- 2. Per-member helpers: own membership or staff
CREATE OR REPLACE FUNCTION public._caller_owns_member_or_staff(_member_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT auth.uid() IS NULL
    OR EXISTS (SELECT 1 FROM public.members m WHERE m.id = _member_id AND m.user_id = auth.uid())
    OR public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager','front_desk','spa_staff','class_instructor','cafe_staff','childcare_staff']::app_role[]);
$$;
REVOKE ALL ON FUNCTION public._caller_owns_member_or_staff(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public._caller_owns_member_or_staff(uuid) TO authenticated, service_role;

ALTER FUNCTION public.get_member_service_utilization(uuid, integer) RENAME TO _get_member_service_utilization_impl;
REVOKE ALL ON FUNCTION public._get_member_service_utilization_impl(uuid, integer) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.get_member_service_utilization(p_member_id uuid, p_days integer DEFAULT 30) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public._caller_owns_member_or_staff(p_member_id) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  RETURN public._get_member_service_utilization_impl(p_member_id, p_days);
END $$;
REVOKE ALL ON FUNCTION public.get_member_service_utilization(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_member_service_utilization(uuid, integer) TO authenticated, service_role;

ALTER FUNCTION public.generate_referral_code(uuid) RENAME TO _generate_referral_code_impl;
REVOKE ALL ON FUNCTION public._generate_referral_code_impl(uuid) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.generate_referral_code(_member_id uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public._caller_owns_member_or_staff(_member_id) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  RETURN public._generate_referral_code_impl(_member_id);
END $$;
REVOKE ALL ON FUNCTION public.generate_referral_code(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_referral_code(uuid) TO authenticated, service_role;

ALTER FUNCTION public.check_and_award_achievements(uuid) RENAME TO _check_and_award_achievements_impl;
REVOKE ALL ON FUNCTION public._check_and_award_achievements_impl(uuid) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.check_and_award_achievements(_member_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public._caller_owns_member_or_staff(_member_id) THEN
    RETURN;
  END IF;
  PERFORM public._check_and_award_achievements_impl(_member_id);
END $$;
REVOKE ALL ON FUNCTION public.check_and_award_achievements(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_and_award_achievements(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.check_goal_milestones(_goal_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_goal RECORD;
BEGIN
  SELECT * INTO v_goal FROM member_goals WHERE id = _goal_id;
  IF NOT FOUND THEN RETURN; END IF;
  IF auth.uid() IS NOT NULL AND v_goal.user_id IS DISTINCT FROM auth.uid()
     AND NOT public._caller_owns_member_or_staff(v_goal.member_id) THEN
    RETURN;
  END IF;
  UPDATE goal_milestones SET achieved_at = now()
  WHERE goal_id = _goal_id AND achieved_at IS NULL AND milestone_value <= v_goal.current_value;
END $$;

-- 3. Amenity use can only be logged against the caller's own membership
ALTER POLICY "Members can log own amenity usage" ON public.amenity_usage_logs
  WITH CHECK (auth.uid() = user_id AND EXISTS (SELECT 1 FROM public.members m WHERE m.id = amenity_usage_logs.member_id AND m.user_id = auth.uid()));

-- 4. Café reviews: "verified purchase" needs a finished order
CREATE OR REPLACE FUNCTION public.cafe_reviews_before_write() RETURNS trigger
LANGUAGE plpgsql SET search_path TO 'public' AS $function$
BEGIN
  NEW.reviewer_display_name := NULLIF(TRIM(NEW.reviewer_display_name), '');
  IF NEW.reviewer_display_name IS NULL THEN
    RAISE EXCEPTION 'A display name is required to submit a café review.';
  END IF;
  IF LENGTH(NEW.reviewer_display_name) > 60 THEN
    NEW.reviewer_display_name := LEFT(NEW.reviewer_display_name, 60);
  END IF;
  IF NEW.comment IS NOT NULL AND LENGTH(NEW.comment) > 1000 THEN
    NEW.comment := LEFT(NEW.comment, 1000);
  END IF;
  IF NEW.tags IS NULL THEN
    NEW.tags := '{}'::TEXT[];
  END IF;
  IF array_length(NEW.tags, 1) > 8 THEN
    NEW.tags := NEW.tags[1:8];
  END IF;
  NEW.is_verified_purchase :=
    NEW.order_id IS NOT NULL
    AND NEW.reviewer_user_id IS NOT NULL
    AND (current_user NOT IN ('authenticated', 'anon') OR NEW.reviewer_user_id = auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.cafe_orders o
      LEFT JOIN public.members m ON m.id = o.member_id
      WHERE o.id = NEW.order_id
        AND o.status IN ('completed', 'ready')
        AND (o.user_id = NEW.reviewer_user_id OR m.user_id = NEW.reviewer_user_id)
    );
  NEW.updated_at := now();
  RETURN NEW;
END;
$function$;

-- 5. Waitlist: people joining always go to the back of the line
CREATE OR REPLACE FUNCTION public.class_waitlist_server_position() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NULL OR public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager','front_desk']::app_role[]) THEN
    RETURN NEW;
  END IF;
  SELECT COALESCE(MAX(w."position"), 0) + 1 INTO NEW."position"
  FROM public.class_waitlist w
  WHERE w.session_id = NEW.session_id AND w.status = 'waiting';
  NEW.status := 'waiting';
  NEW.notified_at := NULL;
  NEW.claim_expires_at := NULL;
  NEW.claimed_at := NULL;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS class_waitlist_server_position ON public.class_waitlist;
CREATE TRIGGER class_waitlist_server_position BEFORE INSERT ON public.class_waitlist
  FOR EACH ROW EXECUTE FUNCTION public.class_waitlist_server_position();

-- 6. Trainers keep client access only while they still hold a staff role
CREATE OR REPLACE FUNCTION public.pt_can_coach_client(_uid uuid, _client uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  SELECT public.pt_is_staff(_uid)
    OR (public.has_any_role(_uid, ARRAY['class_instructor']::app_role[]) AND (
      EXISTS (SELECT 1 FROM public.pt_client_profiles p JOIN public.instructors i ON i.id = p.primary_trainer_id
               WHERE p.user_id = _client AND i.user_id = _uid)
      OR EXISTS (SELECT 1 FROM public.pt_client_trainers ct JOIN public.instructors i ON i.id = ct.instructor_id
               WHERE ct.client_user_id = _client AND ct.ended_at IS NULL AND i.user_id = _uid)
      OR EXISTS (SELECT 1 FROM public.pt_appointments a JOIN public.instructors i ON i.id = a.instructor_id
               WHERE a.user_id = _client AND i.user_id = _uid)));
$function$;

-- 7. Front desk cannot add themselves to an event
ALTER FUNCTION public.admin_add_event_attendee(uuid, text, text, text, text, uuid, text, integer, text, boolean, text) RENAME TO _admin_add_event_attendee_impl;
REVOKE ALL ON FUNCTION public._admin_add_event_attendee_impl(uuid, text, text, text, text, uuid, text, integer, text, boolean, text) FROM PUBLIC, anon, authenticated;
CREATE FUNCTION public.admin_add_event_attendee(_event_id uuid, _first_name text, _last_name text, _email text DEFAULT NULL::text, _phone text DEFAULT NULL::text, _user_id uuid DEFAULT NULL::uuid, _ticket_type text DEFAULT 'member'::text, _amount_cents integer DEFAULT 0, _payment_note text DEFAULT NULL::text, _override boolean DEFAULT false, _override_reason text DEFAULT NULL::text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  _actor uuid := auth.uid();
  _actor_email text;
BEGIN
  IF _actor IS NULL OR NOT public.has_any_role(_actor, ARRAY['super_admin','admin','manager','front_desk']::app_role[]) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_authorized');
  END IF;
  IF NOT public.has_any_role(_actor, ARRAY['super_admin','admin','manager']::app_role[]) THEN
    SELECT lower(email) INTO _actor_email FROM auth.users WHERE id = _actor;
    IF _user_id = _actor OR (_actor_email IS NOT NULL AND lower(trim(coalesce(_email, ''))) = _actor_email) THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'not_authorized');
    END IF;
  END IF;
  RETURN public._admin_add_event_attendee_impl(_event_id, _first_name, _last_name, _email, _phone, _user_id, _ticket_type, _amount_cents, _payment_note, _override, _override_reason);
END $$;
REVOKE ALL ON FUNCTION public.admin_add_event_attendee(uuid, text, text, text, text, uuid, text, integer, text, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_add_event_attendee(uuid, text, text, text, text, uuid, text, integer, text, boolean, text) TO authenticated, service_role;