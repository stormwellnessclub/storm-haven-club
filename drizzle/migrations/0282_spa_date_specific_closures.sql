CREATE TABLE public.spa_schedule_closures (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 closure_date date NOT NULL,
 start_time time NOT NULL DEFAULT '00:00',
 end_time time NOT NULL DEFAULT '24:00',
 therapist_id uuid REFERENCES public.spa_therapists(id),
 note text NOT NULL DEFAULT '',
 exempt_appointment_id uuid REFERENCES public.spa_appointments(id),
 exempt_schedule jsonb,
 created_at timestamptz NOT NULL DEFAULT now(),
 CONSTRAINT spa_closure_time_order CHECK (end_time > start_time)
);
REVOKE ALL ON public.spa_schedule_closures FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.spa_schedule_closures TO authenticated;
GRANT ALL ON public.spa_schedule_closures TO service_role;
ALTER TABLE public.spa_schedule_closures ENABLE ROW LEVEL SECURITY;
CREATE POLICY spa_closures_staff ON public.spa_schedule_closures FOR ALL TO authenticated USING ((select public.has_any_role((select auth.uid()),ARRAY['super_admin','admin','manager','front_desk','spa_staff']::public.app_role[]))) WITH CHECK ((select public.has_any_role((select auth.uid()),ARRAY['super_admin','admin','manager','front_desk','spa_staff']::public.app_role[])));
CREATE INDEX spa_closures_date ON public.spa_schedule_closures(closure_date);
CREATE INDEX spa_closures_therapist ON public.spa_schedule_closures(therapist_id);
CREATE INDEX spa_closures_exemption ON public.spa_schedule_closures(exempt_appointment_id);
CREATE FUNCTION public.spa_closure_schedule(a public.spa_appointments) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT jsonb_build_object('date',a.appointment_date,'time',a.appointment_time,'duration',a.duration_minutes,'cleanup',coalesce(a.cleanup_minutes,15),'staff',a.staff_id,'room',a.room_id,'service',a.service_id,'user',a.user_id,'member',a.member_id);
$$;
REVOKE ALL ON FUNCTION public.spa_closure_schedule(public.spa_appointments) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.enforce_spa_closure_record() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.spa_appointments;
BEGIN
 IF TG_OP='UPDATE' THEN PERFORM pg_advisory_xact_lock(hashtextextended('spa:'||LEAST(OLD.closure_date,NEW.closure_date)::text,0)); END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('spa:'||NEW.closure_date::text,0));
 IF NEW.exempt_appointment_id IS NOT NULL THEN
  SELECT * INTO a FROM public.spa_appointments WHERE id=NEW.exempt_appointment_id;
  IF NOT FOUND OR a.appointment_date<>NEW.closure_date OR (NEW.therapist_id IS NOT NULL AND a.staff_id IS DISTINCT FROM NEW.therapist_id) OR a.status IN ('cancelled','no_show') THEN RAISE EXCEPTION 'The exception must be an existing appointment on this closure date for this therapist.'; END IF;
  IF TG_OP='UPDATE' AND NEW.exempt_appointment_id IS NOT DISTINCT FROM OLD.exempt_appointment_id THEN NEW.exempt_schedule:=OLD.exempt_schedule; ELSE NEW.exempt_schedule:=public.spa_closure_schedule(a); END IF;
 ELSE NEW.exempt_schedule:=NULL;
 END IF;
 IF EXISTS(SELECT 1 FROM public.spa_appointments b WHERE b.appointment_date=NEW.closure_date AND (NEW.therapist_id IS NULL OR b.staff_id=NEW.therapist_id) AND b.status NOT IN ('cancelled','no_show') AND b.id IS DISTINCT FROM NEW.exempt_appointment_id AND tsrange(NEW.closure_date+NEW.start_time,NEW.closure_date+NEW.end_time,'[)') && tsrange(b.appointment_date+b.appointment_time,b.appointment_date+b.appointment_time+make_interval(mins=>b.duration_minutes+coalesce(b.cleanup_minutes,15)),'[)')) THEN RAISE EXCEPTION 'An existing appointment overlaps this closure. Review it before closing this time.'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.enforce_spa_closure_record() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER spa_closure_record_guard BEFORE INSERT OR UPDATE ON public.spa_schedule_closures FOR EACH ROW EXECUTE FUNCTION public.enforce_spa_closure_record();
CREATE FUNCTION public.spa_closure_conflict_id(p_date date,p_time time,p_duration integer,p_cleanup integer,p_staff uuid,p_room uuid,p_exclude uuid DEFAULT NULL) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT c.id FROM public.spa_schedule_closures c WHERE c.closure_date=p_date AND (c.therapist_id IS NULL OR c.therapist_id=p_staff)
 AND tsrange(c.closure_date+c.start_time,c.closure_date+c.end_time,'[)') && tsrange(p_date+p_time,p_date+p_time+make_interval(mins=>p_duration+coalesce(p_cleanup,15)),'[)')
 AND NOT (p_exclude IS NOT NULL AND c.exempt_appointment_id=p_exclude AND EXISTS(SELECT 1 FROM public.spa_appointments a WHERE a.id=p_exclude AND public.spa_closure_schedule(a)=c.exempt_schedule AND a.appointment_date=p_date AND a.appointment_time=p_time AND a.duration_minutes=p_duration AND coalesce(a.cleanup_minutes,15)=coalesce(p_cleanup,15) AND a.staff_id IS NOT DISTINCT FROM p_staff AND a.room_id IS NOT DISTINCT FROM p_room))
 ORDER BY c.id LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.spa_closure_conflict_id(date,time,integer,integer,uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.enforce_spa_schedule_closure() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.status IN ('cancelled','no_show') THEN RETURN NEW; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('spa:'||NEW.appointment_date::text,0));
 IF EXISTS(SELECT 1 FROM public.spa_schedule_closures c WHERE c.closure_date=NEW.appointment_date AND (c.therapist_id IS NULL OR c.therapist_id=NEW.staff_id)
 AND tsrange(c.closure_date+c.start_time,c.closure_date+c.end_time,'[)') && tsrange(NEW.appointment_date+NEW.appointment_time,NEW.appointment_date+NEW.appointment_time+make_interval(mins=>NEW.duration_minutes+coalesce(NEW.cleanup_minutes,15)),'[)')
 AND NOT (TG_OP='UPDATE' AND c.exempt_appointment_id IS NOT DISTINCT FROM NEW.id AND c.exempt_schedule=public.spa_closure_schedule(NEW))) THEN RAISE EXCEPTION 'The spa schedule is closed during the selected time.' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.enforce_spa_schedule_closure() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER spa_schedule_closure_guard BEFORE INSERT OR UPDATE ON public.spa_appointments FOR EACH ROW EXECUTE FUNCTION public.enforce_spa_schedule_closure();
CREATE OR REPLACE FUNCTION public.check_spa_appointment_conflict(p_appointment_date date,p_appointment_time time,p_duration_minutes integer,p_cleanup_minutes integer DEFAULT 15,p_staff_id uuid DEFAULT NULL,p_room_id uuid DEFAULT NULL,p_exclude_appointment_id uuid DEFAULT NULL)
RETURNS TABLE(has_conflict boolean,conflict_type text,conflicting_appointment_id uuid) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE v_start timestamp:=p_appointment_date+p_appointment_time; v_end timestamp; v_id uuid;
BEGIN
 v_end:=v_start+make_interval(mins=>p_duration_minutes+coalesce(p_cleanup_minutes,15));
 v_id:=public.spa_closure_conflict_id(p_appointment_date,p_appointment_time,p_duration_minutes,p_cleanup_minutes,p_staff_id,p_room_id,p_exclude_appointment_id);
 IF v_id IS NOT NULL THEN RETURN QUERY SELECT true,'schedule_closed'::text,v_id; RETURN; END IF;
 IF p_staff_id IS NOT NULL THEN
 SELECT b.id INTO v_id FROM public.spa_therapist_blocks b WHERE b.therapist_id=p_staff_id AND b.block_date=p_appointment_date AND tsrange(b.block_date+b.start_time,b.block_date+b.end_time,'[)') && tsrange(v_start,v_end,'[)') LIMIT 1;
 IF v_id IS NOT NULL THEN RETURN QUERY SELECT true,'staff_block'::text,v_id; RETURN; END IF;
 END IF;
 SELECT a.id INTO v_id FROM public.spa_appointments a WHERE a.appointment_date=p_appointment_date AND a.staff_id=p_staff_id AND a.status IN ('confirmed','pending','checked_in','in_progress') AND (p_exclude_appointment_id IS NULL OR a.id<>p_exclude_appointment_id) AND tsrange(a.appointment_date+a.appointment_time,a.appointment_date+a.appointment_time+make_interval(mins=>coalesce(a.duration_minutes,60)+coalesce(a.cleanup_minutes,15)),'[)') && tsrange(v_start,v_end,'[)') LIMIT 1;
 IF v_id IS NOT NULL THEN RETURN QUERY SELECT true,'staff'::text,v_id; RETURN; END IF;
 SELECT a.id INTO v_id FROM public.spa_appointments a WHERE a.appointment_date=p_appointment_date AND a.room_id=p_room_id AND a.status IN ('confirmed','pending','checked_in','in_progress') AND (p_exclude_appointment_id IS NULL OR a.id<>p_exclude_appointment_id) AND tsrange(a.appointment_date+a.appointment_time,a.appointment_date+a.appointment_time+make_interval(mins=>coalesce(a.duration_minutes,60)+coalesce(a.cleanup_minutes,15)),'[)') && tsrange(v_start,v_end,'[)') LIMIT 1;
 IF v_id IS NOT NULL THEN RETURN QUERY SELECT true,'room'::text,v_id; RETURN; END IF;
 RETURN QUERY SELECT false,NULL::text,NULL::uuid;
END $$;
CREATE OR REPLACE FUNCTION public.get_spa_busy_slots(p_date date) RETURNS TABLE(appointment_time time,duration_minutes integer,cleanup_minutes integer,staff_id uuid,room_id uuid) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT a.appointment_time,coalesce(a.duration_minutes,0),coalesce(a.cleanup_minutes,0),a.staff_id,a.room_id FROM public.spa_appointments a WHERE a.appointment_date=p_date AND a.status IN ('confirmed','pending','checked_in','in_progress')
 UNION ALL SELECT b.start_time,greatest(0,(extract(epoch FROM (b.end_time-b.start_time))/60)::integer),0,NULL::uuid,b.spa_room_id FROM public.private_event_blocks b WHERE b.block_date=p_date AND b.spa_room_id IS NOT NULL
 UNION ALL SELECT b.start_time,(extract(epoch FROM (b.end_time-b.start_time))/60)::integer,0,b.therapist_id,NULL::uuid FROM public.spa_therapist_blocks b WHERE b.block_date=p_date
 UNION ALL SELECT c.start_time,(extract(epoch FROM (c.end_time-c.start_time))/60)::integer,0,c.therapist_id,NULL::uuid FROM public.spa_schedule_closures c WHERE c.closure_date=p_date;
$$;