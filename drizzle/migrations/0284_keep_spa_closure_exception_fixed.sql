CREATE OR REPLACE FUNCTION public.enforce_spa_schedule_closure() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.status IN ('cancelled','no_show') THEN RETURN NEW; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('spa:'||NEW.appointment_date::text,0));
 IF EXISTS(SELECT 1 FROM public.spa_schedule_closures c WHERE c.closure_date=NEW.appointment_date AND (c.therapist_id IS NULL OR c.therapist_id=NEW.staff_id OR (TG_OP='UPDATE' AND c.exempt_appointment_id=NEW.id))
 AND tsrange(c.closure_date+c.start_time,c.closure_date+c.end_time,'[)') && tsrange(NEW.appointment_date+NEW.appointment_time,NEW.appointment_date+NEW.appointment_time+make_interval(mins=>NEW.duration_minutes+coalesce(NEW.cleanup_minutes,15)),'[)')
 AND NOT (TG_OP='UPDATE' AND c.exempt_appointment_id IS NOT DISTINCT FROM NEW.id AND c.exempt_schedule=public.spa_closure_schedule(NEW))) THEN RAISE EXCEPTION 'The spa schedule is closed during the selected time.' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.spa_closure_conflict_id(p_date date,p_time time,p_duration integer,p_cleanup integer,p_staff uuid,p_room uuid,p_exclude uuid DEFAULT NULL) RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT c.id FROM public.spa_schedule_closures c WHERE c.closure_date=p_date AND (c.therapist_id IS NULL OR c.therapist_id=p_staff OR c.exempt_appointment_id=p_exclude)
 AND tsrange(c.closure_date+c.start_time,c.closure_date+c.end_time,'[)') && tsrange(p_date+p_time,p_date+p_time+make_interval(mins=>p_duration+coalesce(p_cleanup,15)),'[)')
 AND NOT (p_exclude IS NOT NULL AND c.exempt_appointment_id=p_exclude AND EXISTS(SELECT 1 FROM public.spa_appointments a WHERE a.id=p_exclude AND public.spa_closure_schedule(a)=c.exempt_schedule AND a.appointment_date=p_date AND a.appointment_time=p_time AND a.duration_minutes=p_duration AND coalesce(a.cleanup_minutes,15)=coalesce(p_cleanup,15) AND a.staff_id IS NOT DISTINCT FROM p_staff AND a.room_id IS NOT DISTINCT FROM p_room))
 ORDER BY c.id LIMIT 1;
$$;