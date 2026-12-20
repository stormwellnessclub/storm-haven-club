ALTER TABLE public.spa_service_requests ADD COLUMN assigned_therapist_id uuid REFERENCES public.spa_therapists(id);
CREATE INDEX spa_requests_assigned_therapist_idx ON public.spa_service_requests(assigned_therapist_id);
CREATE OR REPLACE FUNCTION public.spa_assignment_candidates(p_service_id uuid,p_date date,p_time time,p_duration integer DEFAULT NULL)
RETURNS TABLE(therapist_id uuid,full_name text,approved boolean,available boolean,availability_id uuid,room_id uuid,day_minutes bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT t.id,t.full_name,EXISTS(SELECT 1 FROM spa_therapist_services ts WHERE ts.therapist_id=t.id AND ts.service_id=s.id),
 w.id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM check_spa_appointment_conflict(p_date,p_time,COALESCE(p_duration,s.duration_minutes),s.cleanup_minutes,t.id,w.room_id,NULL) c WHERE c.has_conflict),w.id,w.room_id,
 (SELECT COALESCE(sum(a.duration_minutes),0)::bigint FROM spa_appointments a WHERE a.staff_id=t.id AND a.appointment_date=p_date AND a.status<>'cancelled')
 FROM spa_therapists t CROSS JOIN spa_services s
 LEFT JOIN LATERAL (SELECT v.* FROM spa_service_availability v WHERE v.service_id=s.id AND v.therapist_id=t.id AND v.is_active AND (v.starts_on IS NULL OR v.starts_on<=p_date) AND (v.specific_date=p_date OR (v.specific_date IS NULL AND v.day_of_week=extract(dow from p_date))) AND p_time>=v.start_time AND p_time+make_interval(mins=>COALESCE(p_duration,s.duration_minutes))<=v.end_time ORDER BY v.specific_date NULLS LAST,v.id LIMIT 1) w ON true
 WHERE t.is_active AND s.id=p_service_id AND s.is_active
 ORDER BY 3 DESC,4 DESC,7,t.id;
$$;
REVOKE ALL ON FUNCTION public.spa_assignment_candidates(uuid,date,time,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.spa_assignment_candidates(uuid,date,time,integer) TO service_role;
CREATE OR REPLACE FUNCTION public.staff_spa_assignment_options(p_service_id uuid,p_date date,p_time time)
RETURNS TABLE(therapist_id uuid,full_name text,approved boolean,available boolean,availability_id uuid,room_id uuid,day_minutes bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NOT public.has_any_role(auth.uid(),ARRAY['super_admin','admin','manager','spa_staff','front_desk']::app_role[]) THEN RAISE EXCEPTION 'Staff access required'; END IF;
 RETURN QUERY SELECT * FROM public.spa_assignment_candidates(p_service_id,p_date,p_time,NULL);
END $$;
REVOKE ALL ON FUNCTION public.staff_spa_assignment_options(uuid,date,time) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.staff_spa_assignment_options(uuid,date,time) TO authenticated;
CREATE OR REPLACE FUNCTION public.assign_spa_request_therapist() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE s uuid; BEGIN
 IF TG_OP='INSERT' THEN
 -- Public callers cannot select or broadcast to an arbitrary therapist.
 NEW.assigned_therapist_id:=NULL;
 IF NEW.requested_date IS NOT NULL AND NEW.requested_time ~ '^([01]?[0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$' THEN
 SELECT id INTO s FROM spa_services WHERE is_active AND name=NEW.service_name;
 IF s IS NOT NULL THEN SELECT c.therapist_id INTO NEW.assigned_therapist_id FROM spa_assignment_candidates(s,NEW.requested_date,NEW.requested_time::time,NULL) c WHERE c.approved AND c.available ORDER BY c.day_minutes,c.therapist_id LIMIT 1; END IF;
 END IF;
 ELSIF NEW.assigned_therapist_id IS DISTINCT FROM OLD.assigned_therapist_id AND NEW.assigned_therapist_id IS NOT NULL THEN
 SELECT id INTO s FROM spa_services WHERE is_active AND name=NEW.service_name;
 IF s IS NULL OR NOT EXISTS(SELECT 1 FROM spa_therapist_services WHERE therapist_id=NEW.assigned_therapist_id AND service_id=s) THEN RAISE EXCEPTION 'Therapist is not approved for this treatment'; END IF;
 IF NOT EXISTS(SELECT 1 FROM spa_therapists WHERE id=NEW.assigned_therapist_id AND is_active) THEN RAISE EXCEPTION 'Therapist is inactive'; END IF;
 IF NEW.requested_date IS NOT NULL AND NEW.requested_time ~ '^([01]?[0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$' AND NOT EXISTS(SELECT 1 FROM spa_assignment_candidates(s,NEW.requested_date,NEW.requested_time::time,NULL) c WHERE c.therapist_id=NEW.assigned_therapist_id AND c.available) THEN RAISE EXCEPTION 'Therapist is not available at this time'; END IF;
 END IF;
 RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.assign_spa_request_therapist() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER spa_request_assign BEFORE INSERT OR UPDATE OF assigned_therapist_id ON public.spa_service_requests FOR EACH ROW EXECUTE FUNCTION public.assign_spa_request_therapist();
CREATE TRIGGER spa_request_assignment_alert AFTER UPDATE OF assigned_therapist_id ON public.spa_service_requests FOR EACH ROW WHEN (OLD.assigned_therapist_id IS DISTINCT FROM NEW.assigned_therapist_id AND NEW.assigned_therapist_id IS NOT NULL) EXECUTE FUNCTION public.notify_staff_instant_alert('spa_request');