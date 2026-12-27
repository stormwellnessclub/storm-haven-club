-- Owner rule (Dec 27, 2026): an unsigned Membership Agreement no longer blocks activation;
-- the front desk is alerted at check-in until it is signed.
CREATE OR REPLACE FUNCTION public.enforce_new_member_agreement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='UPDATE' AND NEW.agreement_transition_existing IS DISTINCT FROM OLD.agreement_transition_existing THEN RAISE EXCEPTION 'The agreement transition marker cannot be changed.'; END IF;
 IF TG_OP='INSERT' AND NEW.agreement_transition_existing THEN RAISE EXCEPTION 'New members cannot use historical agreement status.'; END IF;
 IF NEW.agreement_source_application_id IS NOT NULL AND (TG_OP='INSERT' OR NEW.agreement_source_application_id IS DISTINCT FROM OLD.agreement_source_application_id) THEN
 IF NOT (coalesce(auth.role(),'')='service_role' OR public.has_any_role(auth.uid(),ARRAY['super_admin','admin','manager']::public.app_role[])) THEN RAISE EXCEPTION 'Staff approval is required to link an application.' USING ERRCODE='42501'; END IF;
 END IF;
 RETURN NEW;
END $$;