CREATE OR REPLACE FUNCTION public.pt_schedule_waitlist_entries(p_from date, p_to date)
 RETURNS TABLE(id uuid, trainer_id uuid, session_type_id uuid, session_name text, preferred_date date, preferred_time time without time zone, client_user_id uuid, client_name text, phone text, email text, notes text, status text, created_at timestamp with time zone, line_position integer)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_uid uuid := auth.uid(); v_all boolean; v_me uuid;
BEGIN
  IF v_uid IS NULL THEN RETURN; END IF;
  v_all := public.has_any_role(v_uid, ARRAY['admin','super_admin','manager','front_desk']::app_role[]);
  v_me := public.pt_my_instructor_id(v_uid);
  IF NOT v_all AND v_me IS NULL THEN RETURN; END IF;
  RETURN QUERY
  SELECT w.id, w.preferred_trainer_id, w.session_type_id, st.name, w.preferred_date, w.preferred_time, w.client_user_id,
    nullif(trim(coalesce(p.first_name,'')||' '||coalesce(p.last_name,'')),''), p.phone, p.email, w.notes, w.status, w.created_at,
    (row_number() OVER (PARTITION BY w.preferred_trainer_id, w.preferred_date, w.preferred_time ORDER BY w.created_at))::int
  FROM pt_waitlist w
  LEFT JOIN pt_session_types st ON st.id = w.session_type_id
  LEFT JOIN LATERAL (SELECT pp.first_name, pp.last_name, pp.phone, pp.email FROM profiles pp
                     WHERE pp.user_id = w.client_user_id OR pp.id = w.client_user_id LIMIT 1) p ON true
  WHERE w.status IN ('waiting','contacted') AND w.preferred_trainer_id IS NOT NULL AND w.preferred_time IS NOT NULL
    AND w.preferred_date BETWEEN p_from AND p_to AND (v_all OR w.preferred_trainer_id = v_me)
  ORDER BY w.preferred_date, w.preferred_time, w.created_at;
END $function$;