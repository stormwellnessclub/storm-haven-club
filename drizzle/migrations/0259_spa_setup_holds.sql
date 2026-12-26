ALTER TABLE public.spa_appointments
  ADD COLUMN IF NOT EXISTS setup_nudges jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS public.spa_setup_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  auto_client_messages boolean NOT NULL DEFAULT false,
  owner_alerts boolean NOT NULL DEFAULT true,
  alert_user_ids uuid[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
INSERT INTO public.spa_setup_settings (id) VALUES (true) ON CONFLICT (id) DO NOTHING;
ALTER TABLE public.spa_setup_settings ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.spa_setup_settings TO authenticated;
GRANT ALL ON public.spa_setup_settings TO service_role;
CREATE POLICY "Staff read spa setup settings" ON public.spa_setup_settings
  FOR SELECT TO authenticated
  USING ((select public.has_any_role((select auth.uid()), ARRAY['super_admin','admin','manager','front_desk','spa_staff']::public.app_role[])));

-- What each spa appointment still needs before the visit. Single source for the staff list,
-- reminders and set-up messages. p_appointment_ids NULL = every upcoming confirmed appointment.
CREATE OR REPLACE FUNCTION public.spa_setup_status(p_appointment_ids uuid[] DEFAULT NULL)
RETURNS TABLE(
  appointment_id uuid, user_id uuid, client_name text, first_name text, email text, phone text,
  is_member boolean, has_account boolean, needs_waiver boolean, needs_card boolean, needs_intake boolean,
  intake_kind text, service_name text, service_category text, appointment_date date, appointment_time time,
  provider text, status text, setup_nudges jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH a AS (
    SELECT x.* FROM public.spa_appointments x
     WHERE (p_appointment_ids IS NOT NULL AND x.id = ANY (p_appointment_ids))
        OR (p_appointment_ids IS NULL AND x.status = 'confirmed'
            AND (x.appointment_date + x.appointment_time) > (now() AT TIME ZONE 'America/Detroit'))
  ), k AS (
    SELECT a.id,
           s.service_key,
           CASE WHEN s.service_key = 'aella-sculpt' OR lower(coalesce(a.service_category, '')) = 'aella body lab' THEN 'sculpt'
                WHEN lower(coalesce(a.service_category, '')) LIKE '%wrap%' OR lower(coalesce(a.service_name, '')) LIKE '%wrap%' THEN 'body_wrap'
                WHEN lower(coalesce(a.service_category, '')) LIKE '%facial%' THEN 'facial'
                WHEN lower(coalesce(a.service_category, '')) LIKE '%massage%' OR lower(coalesce(a.service_category, '')) LIKE '%body%'
                  OR lower(coalesce(a.service_name, '')) LIKE '%massage%' THEN 'massage'
           END AS kind
      FROM a LEFT JOIN public.spa_services s ON s.id::text = a.service_id::text
  )
  SELECT a.id,
         a.user_id,
         coalesce(nullif(btrim(concat_ws(' ', p.first_name, p.last_name)), ''), nullif(btrim(a.guest_name), '')),
         coalesce(nullif(btrim(p.first_name), ''), nullif(split_part(btrim(coalesce(a.guest_name, '')), ' ', 1), '')),
         coalesce(nullif(btrim(p.email), ''), nullif(btrim(n.email), ''), nullif(btrim(a.guest_email), '')),
         coalesce(nullif(btrim(p.phone), ''), nullif(btrim(n.phone), ''), nullif(btrim(a.guest_phone), '')),
         coalesce(m.active_member, false),
         a.user_id IS NOT NULL,
         a.user_id IS NULL OR NOT EXISTS (
           SELECT 1 FROM public.effective_waiver_status(ARRAY[a.user_id]) w WHERE w.status = 'signed'),
         a.payment_intent_id IS NULL AND a.covered_checkout IS NULL AND a.client_package_id IS NULL AND a.credit_id IS NULL
           AND coalesce(m.card_last4, n.card_last4) IS NULL,
         CASE k.kind
           WHEN 'facial' THEN NOT EXISTS (SELECT 1 FROM public.spa_facial_intakes f WHERE f.appointment_id = a.id AND f.signed_at IS NOT NULL)
           WHEN 'body_wrap' THEN NOT EXISTS (SELECT 1 FROM public.spa_body_wrap_intakes f WHERE f.appointment_id = a.id AND f.signed_at IS NOT NULL)
           WHEN 'massage' THEN NOT EXISTS (SELECT 1 FROM public.spa_intake_forms f WHERE f.appointment_id = a.id AND f.consent_signed IS TRUE)
           WHEN 'sculpt' THEN a.user_id IS NULL OR NOT (
                EXISTS (SELECT 1 FROM public.spa_sculpt_intakes f WHERE f.user_id = a.user_id AND f.service_key = coalesce(k.service_key, 'aella-sculpt'))
            AND EXISTS (SELECT 1 FROM public.spa_sculpt_consents f WHERE f.user_id = a.user_id AND f.service_key = coalesce(k.service_key, 'aella-sculpt')))
           ELSE false
         END,
         k.kind,
         a.service_name, a.service_category, a.appointment_date, a.appointment_time,
         t.full_name, a.status, a.setup_nudges
    FROM a
    JOIN k ON k.id = a.id
    LEFT JOIN LATERAL (SELECT pr.first_name, pr.last_name, pr.email, pr.phone
                         FROM public.profiles pr WHERE pr.user_id = a.user_id LIMIT 1) p ON true
    LEFT JOIN LATERAL (SELECT np.email, np.phone, np.card_last4
                         FROM public.non_member_profiles np WHERE np.user_id = a.user_id LIMIT 1) n ON true
    LEFT JOIN LATERAL (SELECT max(mm.card_last4) AS card_last4, bool_or(mm.status <> 'cancelled') AS active_member
                         FROM public.members mm WHERE mm.user_id = a.user_id) m ON true
    LEFT JOIN public.spa_therapists t ON t.id = a.staff_id;
$$;
REVOKE EXECUTE ON FUNCTION public.spa_setup_status(uuid[]) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.spa_setup_status(uuid[]) TO service_role;

-- Staff list: upcoming appointments still missing something.
CREATE OR REPLACE FUNCTION public.staff_spa_holds_at_risk()
RETURNS TABLE(
  appointment_id uuid, user_id uuid, client_name text, first_name text, email text, phone text,
  is_member boolean, has_account boolean, needs_waiver boolean, needs_card boolean, needs_intake boolean,
  intake_kind text, service_name text, service_category text, appointment_date date, appointment_time time,
  provider text, status text, setup_nudges jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT s.* FROM public.spa_setup_status(NULL) s
   WHERE public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager','front_desk','spa_staff']::public.app_role[])
     AND (NOT s.has_account OR s.needs_waiver OR s.needs_card OR s.needs_intake)
   ORDER BY s.appointment_date, s.appointment_time;
$$;
REVOKE EXECUTE ON FUNCTION public.staff_spa_holds_at_risk() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.staff_spa_holds_at_risk() TO authenticated, service_role;

-- New requests from someone who already has an upcoming appointment.
CREATE OR REPLACE FUNCTION public.staff_spa_request_existing_bookings()
RETURNS TABLE(request_id uuid, appointment_id uuid, service_name text, appointment_date date, appointment_time time)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT DISTINCT ON (r.id) r.id, s.appointment_id, s.service_name, s.appointment_date, s.appointment_time
    FROM public.spa_service_requests r
    JOIN public.spa_setup_status(NULL) s
      ON (lower(btrim(s.email)) = lower(btrim(r.email))
       OR (length(regexp_replace(coalesce(r.phone, ''), '\D', '', 'g')) >= 10
           AND right(regexp_replace(coalesce(s.phone, ''), '\D', '', 'g'), 10) = right(regexp_replace(coalesce(r.phone, ''), '\D', '', 'g'), 10)))
   WHERE r.status = 'new'
     AND public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager','front_desk','spa_staff']::public.app_role[])
   ORDER BY r.id, s.appointment_date, s.appointment_time;
$$;
REVOKE EXECUTE ON FUNCTION public.staff_spa_request_existing_bookings() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.staff_spa_request_existing_bookings() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.staff_set_spa_setup_messages(_auto boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager']::public.app_role[]) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  UPDATE public.spa_setup_settings
     SET auto_client_messages = COALESCE(_auto, false), updated_at = now(), updated_by = auth.uid();
END;
$$;
REVOKE EXECUTE ON FUNCTION public.staff_set_spa_setup_messages(boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.staff_set_spa_setup_messages(boolean) TO authenticated, service_role;

-- A signed-in client picks up appointments booked under their own confirmed email. Same rule as the
-- sign-up trigger, but it no longer depends on the instant the account was created.
CREATE OR REPLACE FUNCTION public.claim_my_spa_guest_appointments()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_count integer := 0;
BEGIN
  IF v_uid IS NULL THEN RETURN 0; END IF;
  SELECT lower(trim(u.email)) INTO v_email FROM auth.users u WHERE u.id = v_uid AND u.email_confirmed_at IS NOT NULL;
  IF v_email IS NULL OR v_email = '' THEN RETURN 0; END IF;
  BEGIN
    UPDATE public.spa_appointments sa SET user_id = v_uid
     WHERE sa.user_id IS NULL AND sa.guest_email IS NOT NULL AND lower(trim(sa.guest_email)) = v_email;
    GET DIAGNOSTICS v_count = ROW_COUNT;
    UPDATE public.spa_body_wrap_intakes i SET user_id = v_uid FROM public.spa_guest_checkouts c
     WHERE c.appointment_id = i.appointment_id AND i.user_id = c.id AND lower(c.guest_email) = v_email;
    UPDATE public.spa_intake_forms i SET user_id = v_uid FROM public.spa_guest_checkouts c
     WHERE c.appointment_id = i.appointment_id AND i.user_id = c.id AND lower(c.guest_email) = v_email;
  EXCEPTION WHEN OTHERS THEN
    RETURN 0;
  END;
  RETURN v_count;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.claim_my_spa_guest_appointments() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.claim_my_spa_guest_appointments() TO authenticated;