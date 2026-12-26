CREATE TABLE public.pt_trainer_waitlist_slots (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), instructor_id uuid NOT NULL REFERENCES public.instructors(id), slot_date date NOT NULL, start_time time NOT NULL CHECK (start_time <= time '23:00'), UNIQUE(instructor_id,slot_date,start_time)
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.pt_trainer_waitlist_slots TO authenticated;
GRANT ALL ON public.pt_trainer_waitlist_slots TO service_role;
ALTER TABLE public.pt_trainer_waitlist_slots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage manual PT waitlist times" ON public.pt_trainer_waitlist_slots FOR ALL TO authenticated USING(public.has_any_role(auth.uid(),ARRAY['admin','super_admin','manager','front_desk']::public.app_role[])) WITH CHECK(public.has_any_role(auth.uid(),ARRAY['admin','super_admin','manager','front_desk']::public.app_role[]));
CREATE FUNCTION public.pt_manual_waitlist_window_valid(p_trainer uuid,p_date date,p_time time) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $f$
 SELECT EXISTS(SELECT 1 FROM public.instructors WHERE id=p_trainer AND is_active)
 AND EXISTS(SELECT 1 FROM public.pt_trainer_day_windows(p_trainer,p_date) w WHERE w.win_start <= ((p_date+p_time) AT TIME ZONE 'America/Detroit') AND w.win_end >= ((p_date+p_time) AT TIME ZONE 'America/Detroit')+interval '60 minutes')
 AND NOT EXISTS(SELECT 1 FROM public.pt_trainer_overrides o WHERE o.instructor_id=p_trainer AND o.kind='block' AND p_date BETWEEN o.date AND coalesce(o.end_date,o.date) AND (o.start_time IS NULL OR o.end_time IS NULL OR (o.start_time < p_time+interval '60 minutes' AND o.end_time > p_time)))
 AND NOT EXISTS(SELECT 1 FROM public.class_sessions c WHERE c.instructor_id=p_trainer AND NOT coalesce(c.is_cancelled,false) AND c.session_date BETWEEN p_date-1 AND p_date+1 AND ((c.session_date+c.start_time) AT TIME ZONE 'America/Detroit') < ((p_date+p_time) AT TIME ZONE 'America/Detroit')+interval '60 minutes' AND ((c.session_date+c.end_time) AT TIME ZONE 'America/Detroit') > ((p_date+p_time) AT TIME ZONE 'America/Detroit'));
$f$;
REVOKE ALL ON FUNCTION public.pt_manual_waitlist_window_valid(uuid,date,time) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pt_manual_waitlist_window_valid(uuid,date,time) TO service_role;
CREATE FUNCTION public.guard_pt_manual_waitlist_window() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $f$
BEGIN
 IF NOT public.pt_manual_waitlist_window_valid(NEW.instructor_id,NEW.slot_date,NEW.start_time) THEN RAISE EXCEPTION 'Waitlist time must fit working hours and cannot overlap a class or time off.'; END IF;
 RETURN NEW;
END $f$;
REVOKE ALL ON FUNCTION public.guard_pt_manual_waitlist_window() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER validate_manual_pt_waitlist_window BEFORE INSERT OR UPDATE ON public.pt_trainer_waitlist_slots FOR EACH ROW EXECUTE FUNCTION public.guard_pt_manual_waitlist_window();
CREATE FUNCTION public.pt_client_time_is_waitlist_only(p_trainer uuid,p_start timestamptz,p_end timestamptz) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $f$
 SELECT EXISTS(SELECT 1 FROM public.pt_trainer_waitlist_slots s WHERE s.instructor_id=p_trainer AND ((s.slot_date+s.start_time) AT TIME ZONE 'America/Detroit') < p_end AND ((s.slot_date+s.start_time) AT TIME ZONE 'America/Detroit')+interval '60 minutes' > p_start);
$f$;
REVOKE ALL ON FUNCTION public.pt_client_time_is_waitlist_only(uuid,timestamptz,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pt_client_time_is_waitlist_only(uuid,timestamptz,timestamptz) TO service_role;
CREATE FUNCTION public.pt_manual_waitlist_slot_eligible(p_start timestamptz,p_type uuid,p_trainer uuid,p_uid uuid) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $f$
DECLARE st public.pt_session_types; r jsonb;
BEGIN
 SELECT * INTO st FROM public.pt_session_types WHERE id=p_type AND is_active AND client_requestable;
 IF st.id IS NULL OR st.duration_minutes > 60 OR p_start IS NULL OR p_start<=now() THEN RETURN false; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.pt_trainer_services WHERE instructor_id=p_trainer AND session_type_id=st.id) THEN RETURN false; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.pt_trainer_waitlist_slots s WHERE s.instructor_id=p_trainer AND ((s.slot_date+s.start_time) AT TIME ZONE 'America/Detroit')=p_start AND public.pt_manual_waitlist_window_valid(s.instructor_id,s.slot_date,s.start_time)) THEN RETURN false; END IF;
 r:=public.pt_check_slot_core(p_start,p_start+make_interval(mins=>st.duration_minutes),p_trainer,st.default_location_id,NULL,st.format,p_uid,st.id);
 IF coalesce(r->>'availability','')<>'available' OR jsonb_array_length(coalesce(r->'client_conflicts','[]'::jsonb))>0 THEN RETURN false; END IF;
 RETURN true;
END $f$;
REVOKE ALL ON FUNCTION public.pt_manual_waitlist_slot_eligible(timestamptz,uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pt_manual_waitlist_slot_eligible(timestamptz,uuid,uuid,uuid) TO service_role;
CREATE FUNCTION public.pt_client_published_day_windows(p_trainer uuid,p_date date) RETURNS TABLE(win_start timestamptz,win_end timestamptz,source text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $f$
 SELECT * FROM public.pt_trainer_day_windows_public(p_trainer,p_date)
 UNION ALL
 SELECT ((s.slot_date+s.start_time) AT TIME ZONE 'America/Detroit'),((s.slot_date+s.start_time) AT TIME ZONE 'America/Detroit')+interval '60 minutes','manual_waitlist'::text FROM public.pt_trainer_waitlist_slots s WHERE s.instructor_id=p_trainer AND s.slot_date=p_date AND public.pt_manual_waitlist_window_valid(s.instructor_id,s.slot_date,s.start_time);
$f$;
REVOKE ALL ON FUNCTION public.pt_client_published_day_windows(uuid,date) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pt_client_published_day_windows(uuid,date) TO service_role;
DO $change$
DECLARE def text; changed text; fn text;
BEGIN
 SELECT pg_get_functiondef('public.pt_client_slot_is_open(timestamptz,uuid,uuid,uuid)'::regprocedure) INTO def;
 changed:=replace(def,'IF p_start <= now() THEN RETURN false; END IF;','IF public.pt_client_time_is_waitlist_only(p_trainer_id,p_start,p_start+make_interval(mins=>st.duration_minutes)) THEN RETURN false; END IF; IF p_start <= now() THEN RETURN false; END IF;');
 IF changed=def THEN RAISE EXCEPTION 'Open-slot guard anchor not found'; END IF;
 EXECUTE changed;
 SELECT pg_get_functiondef('public.pt_client_slot_is_full(timestamptz,uuid,uuid,uuid)'::regprocedure) INTO def;
 changed:=replace(def,'IF p_start <= now() THEN RETURN false; END IF;','IF p_start <= now() THEN RETURN false; END IF; IF public.pt_manual_waitlist_slot_eligible(p_start,p_session_type_id,p_trainer_id,p_uid) THEN RETURN true; END IF;');
 IF changed=def THEN RAISE EXCEPTION 'Full-slot guard anchor not found'; END IF;
 EXECUTE changed;
 FOREACH fn IN ARRAY ARRAY['public.pt_client_request_times_all(uuid,date,integer)','public.pt_client_request_times(uuid,uuid,date,integer)'] LOOP
  SELECT pg_get_functiondef(fn::regprocedure) INTO def;
  changed:=replace(def,'public.pt_trainer_day_windows_public(','public.pt_client_published_day_windows(');
  IF changed=def THEN RAISE EXCEPTION 'Client time generator anchor not found: %',fn; END IF;
  EXECUTE changed;
 END LOOP;
 SELECT pg_get_functiondef('public.pt_request_create(uuid,uuid,date,time,text,text,time,time,text,timestamptz)'::regprocedure) INTO def;
 changed:=replace(def,'IF v_flex = ''window'' THEN','IF public.pt_client_time_is_waitlist_only(p_trainer_id,((v_date+v_time) AT TIME ZONE ''America/Detroit''),((v_date+v_time) AT TIME ZONE ''America/Detroit'')+make_interval(mins=>v_st.duration_minutes)) THEN RAISE EXCEPTION ''This time is waitlist-only. Please join the waitlist.''; END IF; IF v_flex = ''window'' THEN');
 IF changed=def THEN RAISE EXCEPTION 'Request-create guard anchor not found'; END IF;
 EXECUTE changed;
END $change$;