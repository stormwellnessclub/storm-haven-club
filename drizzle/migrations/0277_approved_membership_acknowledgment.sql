-- Permit the current-version marker to change in a future managed introduction,
-- while preventing any change to document evidence or deletion.
CREATE FUNCTION public.guard_membership_agreement_version() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF TG_OP='DELETE' OR (to_jsonb(NEW)-'is_current') IS DISTINCT FROM (to_jsonb(OLD)-'is_current') THEN RAISE EXCEPTION 'Agreement document metadata is immutable.'; END IF;
 RETURN NEW;
END $$;
DROP TRIGGER agreement_versions_immutable ON public.membership_agreement_versions;
CREATE TRIGGER agreement_versions_immutable BEFORE UPDATE OR DELETE ON public.membership_agreement_versions FOR EACH ROW EXECUTE FUNCTION public.guard_membership_agreement_version();
REVOKE ALL ON FUNCTION public.guard_membership_agreement_version() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.validate_application_signing() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE k text; s jsonb; v public.membership_agreement_versions;
BEGIN
 IF TG_OP='UPDATE' AND NEW.application_signing IS NOT DISTINCT FROM OLD.application_signing THEN RETURN NEW; END IF;
 IF NEW.application_signing IS NULL THEN
   IF TG_OP='INSERT' AND coalesce(auth.role(),'') IN ('anon','authenticated') THEN RAISE EXCEPTION 'Initials and a typed or drawn signature are required.' USING ERRCODE='23514'; END IF;
   RETURN NEW;
 END IF;
 s := NEW.application_signing;
 SELECT * INTO v FROM public.membership_agreement_versions WHERE is_current;
 IF s->>'membership_agreement_version_id' IS DISTINCT FROM v.id::text THEN RAISE EXCEPTION 'Review and sign the new Membership Agreement before submitting.' USING ERRCODE='23514'; END IF;
 FOREACH k IN ARRAY ARRAY['commitment','initiation_fee','membership_agreement','liability_waiver','card_on_file','final_readiness'] LOOP
   IF coalesce(s->'initials'->>k,'') !~ '^[A-Za-z]{1,10}$' THEN RAISE EXCEPTION 'Initial each acknowledgment before submitting.' USING ERRCODE='23514'; END IF;
 END LOOP;
 IF s->>'mode'='typed' THEN
   IF length(btrim(coalesce(s->>'signature',''))) < 2 OR length(s->>'signature') > 200 THEN RAISE EXCEPTION 'A typed signature is required.' USING ERRCODE='23514'; END IF;
 ELSIF s->>'mode'='drawn' THEN
   IF coalesce(s->>'signature','') !~ '^data:image/png;base64,[A-Za-z0-9+/=]+$' OR length(s->>'signature') > 50000 OR length(s->>'signature') < 100 THEN RAISE EXCEPTION 'A drawn signature is required.' USING ERRCODE='23514'; END IF;
 ELSE RAISE EXCEPTION 'Choose a typed or drawn signature.' USING ERRCODE='23514'; END IF;
 IF NEW.one_year_commitment IS DISTINCT FROM true OR NEW.ack_initiation_fee IS DISTINCT FROM true OR NEW.membership_agreement_signed IS DISTINCT FROM true OR NEW.liability_waiver_signed IS DISTINCT FROM true OR NEW.ack_card_on_file IS DISTINCT FROM true OR NEW.ack_final_readiness IS DISTINCT FROM true THEN RAISE EXCEPTION 'Acknowledge every application term before signing.' USING ERRCODE='23514'; END IF;
 NEW.application_signing := s || jsonb_build_object('signed_at',now(),'version',v.label,'membership_agreement_version_id',v.id,'membership_agreement_sha256',v.document_sha256,'commitment_text','I accept the one year (12 months) annual commitment, monthly installments toward that obligation, and restrictions on voluntary early termination in the Membership Agreement','membership_agreement',v.document_url,'liability_waiver','liability-waiver-2026-12-20.pdf');
 RETURN NEW;
END $$;
