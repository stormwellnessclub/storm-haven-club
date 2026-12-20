CREATE OR REPLACE FUNCTION public.spa_online_assignment(p_service_id uuid,p_date date,p_time time,p_duration integer DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ DECLARE result uuid; has_approved boolean; BEGIN
 SELECT EXISTS(SELECT 1 FROM spa_therapist_services WHERE service_id=p_service_id) INTO has_approved;
 IF has_approved THEN
 SELECT c.availability_id INTO result FROM spa_assignment_candidates(p_service_id,p_date,p_time,p_duration) c WHERE c.approved AND c.available ORDER BY c.day_minutes,c.therapist_id LIMIT 1;
 ELSE
 SELECT v.id INTO result FROM spa_service_availability v JOIN spa_services s ON s.id=v.service_id WHERE s.is_active AND v.is_active AND v.service_id=p_service_id AND (v.starts_on IS NULL OR v.starts_on<=p_date) AND (v.specific_date=p_date OR (v.specific_date IS NULL AND v.day_of_week=extract(dow from p_date))) AND p_time>=v.start_time AND p_time+make_interval(mins=>COALESCE(p_duration,s.duration_minutes))<=v.end_time AND (v.therapist_id IS NOT NULL OR v.room_id IS NOT NULL) AND NOT EXISTS(SELECT 1 FROM check_spa_appointment_conflict(p_date,p_time,COALESCE(p_duration,s.duration_minutes),s.cleanup_minutes,v.therapist_id,v.room_id,NULL) c WHERE c.has_conflict) ORDER BY v.id LIMIT 1;
 END IF;
 RETURN result; END $$;
REVOKE ALL ON FUNCTION public.spa_online_assignment(uuid,date,time,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.spa_online_assignment(uuid,date,time,integer) TO anon,authenticated,service_role;