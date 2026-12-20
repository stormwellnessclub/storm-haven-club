CREATE OR REPLACE FUNCTION public.spa_assignment_candidates(p_service_id uuid,p_date date,p_time time,p_duration integer DEFAULT NULL)
RETURNS TABLE(therapist_id uuid,full_name text,approved boolean,available boolean,availability_id uuid,room_id uuid,day_minutes bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT t.id,t.full_name,EXISTS(SELECT 1 FROM spa_therapist_services ts WHERE ts.therapist_id=t.id AND ts.service_id=s.id),w.id IS NOT NULL,w.id,w.room_id,
 (SELECT COALESCE(sum(a.duration_minutes),0)::bigint FROM spa_appointments a WHERE a.staff_id=t.id AND a.appointment_date=p_date AND a.status<>'cancelled')
 FROM spa_therapists t CROSS JOIN spa_services s
 LEFT JOIN LATERAL (SELECT v.* FROM spa_service_availability v WHERE v.service_id=s.id AND v.therapist_id=t.id AND v.is_active AND (v.starts_on IS NULL OR v.starts_on<=p_date) AND (v.specific_date=p_date OR (v.specific_date IS NULL AND v.day_of_week=extract(dow from p_date))) AND p_time>=v.start_time AND extract(epoch from p_time)+COALESCE(p_duration,s.duration_minutes)*60<=extract(epoch from v.end_time) AND NOT EXISTS(SELECT 1 FROM check_spa_appointment_conflict(p_date,p_time,COALESCE(p_duration,s.duration_minutes),s.cleanup_minutes,t.id,v.room_id,NULL) c WHERE c.has_conflict) ORDER BY v.specific_date NULLS LAST,v.id LIMIT 1) w ON true
 WHERE t.is_active AND s.id=p_service_id AND s.is_active
 ORDER BY 3 DESC,4 DESC,7,t.id;
$$;
REVOKE ALL ON FUNCTION public.spa_assignment_candidates(uuid,date,time,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.spa_assignment_candidates(uuid,date,time,integer) TO service_role;