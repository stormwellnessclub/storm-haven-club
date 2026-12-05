ALTER TABLE public.membership_applications
  ADD COLUMN IF NOT EXISTS reapplied_at timestamptz,
  ADD COLUMN IF NOT EXISTS previous_versions jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE OR REPLACE FUNCTION public.apply_pending_reapplication(p_client_key text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_payload jsonb;
  v_app public.membership_applications;
  v_keys text[];
  v_old jsonb;
  v_new jsonb;
BEGIN
  SELECT payload INTO v_payload FROM public.application_submit_attempts
   WHERE client_key = p_client_key AND created_at > now() - interval '1 day';
  IF v_payload IS NULL THEN RETURN NULL; END IF;

  SELECT * INTO v_app FROM public.membership_applications
   WHERE lower(email) = lower(v_payload->>'email') AND status = 'pending'
   ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
  IF v_app.id IS NULL THEN RETURN NULL; END IF;

  v_new := v_payload - 'status' - 'id' - 'created_at' - 'email';
  SELECT array_agg(k) INTO v_keys FROM jsonb_object_keys(v_new) k;
  SELECT jsonb_object_agg(k, to_jsonb(v_app)->k) INTO v_old FROM unnest(v_keys) k;

  -- Same answers (double tap): nothing to change.
  IF v_old = v_new THEN RETURN v_app.id; END IF;

  UPDATE public.membership_applications a SET
    previous_versions = a.previous_versions || jsonb_build_array(v_old || jsonb_build_object('replaced_at', now())),
    reapplied_at = now(),
    first_name = r.first_name, last_name = r.last_name, full_name = r.full_name,
    date_of_birth = r.date_of_birth, gender = r.gender, address = r.address, city = r.city,
    state = r.state, zip_code = r.zip_code, country = r.country, phone = r.phone,
    membership_plan = r.membership_plan, wellness_goals = r.wellness_goals, other_goals = r.other_goals,
    services_interested = r.services_interested, other_services = r.other_services,
    previous_member = r.previous_member, motivations = r.motivations, other_motivation = r.other_motivation,
    lifestyle_integration = r.lifestyle_integration, holistic_wellness = r.holistic_wellness,
    referred_by_member = r.referred_by_member, founding_member = r.founding_member,
    payment_info_provided = coalesce(r.payment_info_provided, a.payment_info_provided),
    stripe_customer_id = coalesce(r.stripe_customer_id, a.stripe_customer_id),
    card_brand = coalesce(r.card_brand, a.card_brand), card_last4 = coalesce(r.card_last4, a.card_last4),
    card_exp_month = coalesce(r.card_exp_month, a.card_exp_month), card_exp_year = coalesce(r.card_exp_year, a.card_exp_year)
  FROM jsonb_populate_record(NULL::public.membership_applications, v_payload) r
  WHERE a.id = v_app.id;

  UPDATE public.application_submit_attempts SET application_id = v_app.id WHERE client_key = p_client_key;
  RETURN v_app.id;
END $$;

REVOKE EXECUTE ON FUNCTION public.apply_pending_reapplication(text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_pending_reapplication(text) TO service_role;