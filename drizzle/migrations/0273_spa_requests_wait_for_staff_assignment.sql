CREATE OR REPLACE FUNCTION public.assign_spa_request_therapist() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE s uuid; BEGIN
 IF TG_OP='INSERT' THEN
 -- Request texts wait for staff assignment; never trust a public caller's selection.
 NEW.assigned_therapist_id:=NULL;
 ELSIF NEW.assigned_therapist_id IS DISTINCT FROM OLD.assigned_therapist_id AND NEW.assigned_therapist_id IS NOT NULL THEN
 IF NOT public.has_any_role(auth.uid(),ARRAY['super_admin','admin','manager','spa_staff','front_desk']::app_role[]) AND COALESCE(auth.role(),'')<>'service_role' THEN RAISE EXCEPTION 'Staff access required'; END IF;
 SELECT id INTO s FROM spa_services WHERE is_active AND name=NEW.service_name;
 IF s IS NULL OR NOT EXISTS(SELECT 1 FROM spa_therapist_services WHERE therapist_id=NEW.assigned_therapist_id AND service_id=s) THEN RAISE EXCEPTION 'Therapist is not approved for this treatment'; END IF;
 IF NOT EXISTS(SELECT 1 FROM spa_therapists WHERE id=NEW.assigned_therapist_id AND is_active) THEN RAISE EXCEPTION 'Therapist is inactive'; END IF;
 IF NEW.requested_date IS NOT NULL AND NEW.requested_time ~ '^([01]?[0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$' AND NOT EXISTS(SELECT 1 FROM spa_assignment_candidates(s,NEW.requested_date,NEW.requested_time::time,NULL) c WHERE c.therapist_id=NEW.assigned_therapist_id AND c.available) THEN RAISE EXCEPTION 'Therapist is not available at this time'; END IF;
 END IF;
 RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.assign_spa_request_therapist() FROM PUBLIC,anon,authenticated;