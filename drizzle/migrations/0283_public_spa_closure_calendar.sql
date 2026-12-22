CREATE FUNCTION public.get_spa_closure_slots(p_from date,p_to date) RETURNS TABLE(closure_date date,appointment_time time,duration_minutes integer,cleanup_minutes integer,staff_id uuid,room_id uuid) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT c.closure_date,c.start_time,(extract(epoch FROM(c.end_time-c.start_time))/60)::integer,0,c.therapist_id,NULL::uuid FROM public.spa_schedule_closures c WHERE c.closure_date BETWEEN p_from AND LEAST(p_to,p_from+365) ORDER BY c.closure_date,c.start_time,c.id;
$$;
REVOKE ALL ON FUNCTION public.get_spa_closure_slots(date,date) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.get_spa_closure_slots(date,date) TO anon,authenticated,service_role;