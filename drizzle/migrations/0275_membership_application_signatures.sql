ALTER TABLE public.membership_applications ADD COLUMN application_signing jsonb;
CREATE OR REPLACE FUNCTION public.validate_application_signing() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE k text; s jsonb;
BEGIN
 IF TG_OP='UPDATE' AND NEW.application_signing IS NOT DISTINCT FROM OLD.application_signing THEN RETURN NEW; END IF;
 IF NEW.application_signing IS NULL THEN
   IF TG_OP='INSERT' AND coalesce(auth.role(),'') IN ('anon','authenticated') THEN RAISE EXCEPTION 'Initials and a typed or drawn signature are required.' USING ERRCODE='23514'; END IF;
   RETURN NEW;
 END IF;
 s := NEW.application_signing;
 FOREACH k IN ARRAY ARRAY['commitment','initiation_fee','membership_agreement','liability_waiver','card_on_file','final_readiness'] LOOP
   IF coalesce(s->'initials'->>k,'') !~ '^[A-Za-z]{1,10}$' THEN RAISE EXCEPTION 'Initial each acknowledgment before submitting.' USING ERRCODE='23514'; END IF;
 END LOOP;
 IF s->>'mode'='typed' THEN
   IF length(btrim(coalesce(s->>'signature',''))) < 2 OR length(s->>'signature') > 200 THEN RAISE EXCEPTION 'A typed signature is required.' USING ERRCODE='23514'; END IF;
 ELSIF s->>'mode'='drawn' THEN
   IF coalesce(s->>'signature','') !~ '^data:image/png;base64,[A-Za-z0-9+/=]+$' OR length(s->>'signature') > 50000 OR length(s->>'signature') < 100 THEN RAISE EXCEPTION 'A drawn signature is required.' USING ERRCODE='23514'; END IF;
 ELSE RAISE EXCEPTION 'Choose a typed or drawn signature.' USING ERRCODE='23514'; END IF;
 IF NEW.one_year_commitment IS DISTINCT FROM true OR NEW.ack_initiation_fee IS DISTINCT FROM true OR NEW.membership_agreement_signed IS DISTINCT FROM true OR NEW.liability_waiver_signed IS DISTINCT FROM true OR NEW.ack_card_on_file IS DISTINCT FROM true OR NEW.ack_final_readiness IS DISTINCT FROM true THEN RAISE EXCEPTION 'Acknowledge every application term before signing.' USING ERRCODE='23514'; END IF;
 NEW.application_signing := s || jsonb_build_object('signed_at',now(),'version','2026-12-20','commitment_text','I understand that Storm Wellness Club membership requires a commitment of one year (12 months) upon activation. There is no early termination option.','membership_agreement','membership-agreement-2026-12-20.pdf','liability_waiver','liability-waiver-2026-12-20.pdf');
 RETURN NEW;
END $$;
CREATE TRIGGER validate_application_signing BEFORE INSERT OR UPDATE OF application_signing ON public.membership_applications FOR EACH ROW EXECUTE FUNCTION public.validate_application_signing();
REVOKE ALL ON FUNCTION public.validate_application_signing() FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.apply_pending_reapplication(p_client_key text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public AS $function$
DECLARE v_payload jsonb; v_app public.membership_applications; v_keys text[]; v_old jsonb; v_new jsonb;
BEGIN
 SELECT payload INTO v_payload FROM public.application_submit_attempts WHERE client_key=p_client_key AND created_at>now()-interval '1 day';
 IF v_payload IS NULL THEN RETURN NULL; END IF;
 SELECT * INTO v_app FROM public.membership_applications WHERE lower(email)=lower(v_payload->>'email') AND status='pending' ORDER BY created_at DESC LIMIT 1 FOR UPDATE;
 IF v_app.id IS NULL THEN RETURN NULL; END IF;
 IF v_app.date_of_birth IS NULL OR v_app.date_of_birth::text IS DISTINCT FROM left(v_payload->>'date_of_birth',10) THEN RETURN NULL; END IF;
 IF v_payload->'application_signing' IS NULL OR v_payload->'application_signing'='null'::jsonb THEN RAISE EXCEPTION 'Initials and a typed or drawn signature are required.' USING ERRCODE='23514'; END IF;
 v_new:=v_payload-'status'-'id'-'created_at'-'email';
 SELECT array_agg(k) INTO v_keys FROM jsonb_object_keys(v_new) k;
 SELECT jsonb_object_agg(k,to_jsonb(v_app)->k) INTO v_old FROM unnest(v_keys) k;
 IF v_old=v_new THEN RETURN v_app.id; END IF;
 UPDATE public.membership_applications a SET previous_versions=a.previous_versions||jsonb_build_array(v_old||jsonb_build_object('replaced_at',now())),reapplied_at=now(),
 first_name=r.first_name,last_name=r.last_name,full_name=r.full_name,date_of_birth=r.date_of_birth,gender=r.gender,address=r.address,city=r.city,state=r.state,zip_code=r.zip_code,country=r.country,phone=r.phone,
 membership_plan=r.membership_plan,wellness_goals=r.wellness_goals,other_goals=r.other_goals,services_interested=r.services_interested,other_services=r.other_services,previous_member=r.previous_member,motivations=r.motivations,other_motivation=r.other_motivation,lifestyle_integration=r.lifestyle_integration,holistic_wellness=r.holistic_wellness,referred_by_member=r.referred_by_member,founding_member=r.founding_member,
 payment_info_provided=coalesce(r.payment_info_provided,a.payment_info_provided),stripe_customer_id=coalesce(r.stripe_customer_id,a.stripe_customer_id),card_brand=coalesce(r.card_brand,a.card_brand),card_last4=coalesce(r.card_last4,a.card_last4),card_exp_month=coalesce(r.card_exp_month,a.card_exp_month),card_exp_year=coalesce(r.card_exp_year,a.card_exp_year),
 one_year_commitment=r.one_year_commitment,membership_agreement_signed=r.membership_agreement_signed,liability_waiver_signed=r.liability_waiver_signed,ack_initiation_fee=r.ack_initiation_fee,ack_card_on_file=r.ack_card_on_file,ack_final_readiness=r.ack_final_readiness,application_signing=r.application_signing
 FROM jsonb_populate_record(NULL::public.membership_applications,v_payload) r WHERE a.id=v_app.id;
 UPDATE public.application_submit_attempts SET application_id=v_app.id WHERE client_key=p_client_key;
 RETURN v_app.id;
END $function$;