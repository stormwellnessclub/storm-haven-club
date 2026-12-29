-- Optional deadlines; legacy required timestamps remain compatible.
ALTER TABLE public.operations_shifts ADD COLUMN timing_configured boolean NOT NULL DEFAULT true;
ALTER TABLE public.operations_rounds ADD COLUMN has_deadline boolean NOT NULL DEFAULT true;
COMMENT ON COLUMN public.operations_shifts.timing_configured IS 'False means starts_at and ends_at are internal Detroit day bounds, not employee hours.';
COMMENT ON COLUMN public.operations_rounds.has_deadline IS 'False means due_at is an internal day bound, not a task deadline.';
CREATE OR REPLACE FUNCTION public.operations_open_shift(p_date date,p_kind text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE cfg operations_timetables%ROWTYPE; sid uuid; rid uuid; i integer; timed boolean; day_start timestamptz; day_end timestamptz;
BEGIN
 IF NOT public.operations_can_work() THEN RAISE EXCEPTION 'Staff access required'; END IF;
 IF p_date IS NULL OR p_kind IS NULL OR p_kind NOT IN ('opening','closing') THEN RAISE EXCEPTION 'Choose a date and shift'; END IF;
 SELECT * INTO cfg FROM operations_timetables WHERE shift_kind=p_kind;
 timed:=cfg.start_time IS NOT NULL AND cfg.end_time IS NOT NULL AND array_length(cfg.round_times,1)=5 AND NOT EXISTS(SELECT 1 FROM unnest(cfg.round_times) t WHERE t IS NULL);
 timed:=coalesce(timed,false);
 day_start:=p_date::timestamp AT TIME ZONE 'America/Detroit'; day_end:=(p_date+1)::timestamp AT TIME ZONE 'America/Detroit';
 PERFORM pg_advisory_xact_lock(hashtextextended('operations:'||p_date::text||':'||p_kind,0));
 INSERT INTO operations_shifts(operation_date,shift_kind,starts_at,ends_at,created_by,timing_configured) VALUES(p_date,p_kind,CASE WHEN timed THEN (p_date+cfg.start_time) AT TIME ZONE 'America/Detroit' ELSE day_start END,CASE WHEN timed THEN (p_date+cfg.end_time) AT TIME ZONE 'America/Detroit' ELSE day_end END,auth.uid(),timed) ON CONFLICT DO NOTHING RETURNING id INTO sid;
 IF sid IS NULL THEN SELECT id INTO sid FROM operations_shifts WHERE operation_date=p_date AND shift_kind=p_kind; RETURN sid; END IF;
 FOR i IN 1..5 LOOP INSERT INTO operations_rounds(shift_id,kind,round_number,label,due_at,has_deadline) VALUES(sid,'round',i,'Round '||i,CASE WHEN timed THEN (p_date+cfg.round_times[i]) AT TIME ZONE 'America/Detroit' ELSE day_end END,timed) RETURNING id INTO rid; PERFORM operations_fill_round(rid,'round'); END LOOP;
 INSERT INTO operations_rounds(shift_id,kind,label,due_at,has_deadline) VALUES(sid,'opening','Opening', CASE WHEN timed THEN (p_date+cfg.start_time) AT TIME ZONE 'America/Detroit' ELSE day_end END,timed) RETURNING id INTO rid; PERFORM operations_fill_round(rid,'opening');
 INSERT INTO operations_rounds(shift_id,kind,label,due_at,has_deadline) VALUES(sid,'closing','Closing',CASE WHEN timed THEN (p_date+cfg.end_time) AT TIME ZONE 'America/Detroit' ELSE day_end END,timed) RETURNING id INTO rid; PERFORM operations_fill_round(rid,'closing'); RETURN sid;
END $$;
CREATE OR REPLACE FUNCTION public.operations_day(p_date date,p_kind text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE sid uuid; result jsonb;
BEGIN
 IF NOT public.operations_can_work() THEN RAISE EXCEPTION 'Staff access required'; END IF;
 SELECT id INTO sid FROM operations_shifts WHERE operation_date=p_date AND shift_kind=p_kind;
 SELECT jsonb_build_object('now',now(),'can_manage',operations_can_manage(),
 'shift',(SELECT to_jsonb(s) FROM operations_shifts s WHERE id=sid),
 'timetables',(SELECT jsonb_agg(to_jsonb(c) ORDER BY shift_kind) FROM operations_timetables c),
 'rounds',coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY kind,round_number,due_at,id) FROM operations_rounds r WHERE shift_id=sid),'[]'::jsonb),
 'tasks',coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY sort_order,t.id) FROM operations_tasks t JOIN operations_rounds r ON r.id=t.round_id WHERE r.shift_id=sid),'[]'::jsonb),
 'templates',coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY sort_order,id) FROM operations_templates t WHERE active),'[]'::jsonb),
 'roster',coalesce((SELECT jsonb_agg(x ORDER BY x.name,x.user_id) FROM (SELECT DISTINCT p.user_id,btrim(concat_ws(' ',p.first_name,p.last_name)) name,upper(left(coalesce(p.first_name,''),1)||left(coalesce(p.last_name,''),1)) initials FROM profiles p JOIN user_roles r ON r.user_id=p.user_id WHERE p.merged_into_user_id IS NULL) x),'[]'::jsonb),
 'handoff',coalesce((SELECT jsonb_agg(x ORDER BY x.due_at,x.id) FROM (SELECT t.*,r.label round_label,r.kind round_kind,r.due_at,s.operation_date,s.shift_kind FROM operations_tasks t JOIN operations_rounds r ON r.id=t.round_id JOIN operations_shifts s ON s.id=r.shift_id WHERE t.status<>'completed' AND ((r.has_deadline AND r.due_at<now()) OR (NOT r.has_deadline AND s.operation_date<(now() AT TIME ZONE 'America/Detroit')::date)) AND s.id IS DISTINCT FROM sid ORDER BY r.due_at,t.id LIMIT 100) x),'[]'::jsonb),
 'handoff_count',(SELECT count(*) FROM operations_tasks t JOIN operations_rounds r ON r.id=t.round_id JOIN operations_shifts s ON s.id=r.shift_id WHERE t.status<>'completed' AND ((r.has_deadline AND r.due_at<now()) OR (NOT r.has_deadline AND s.operation_date<(now() AT TIME ZONE 'America/Detroit')::date)) AND s.id IS DISTINCT FROM sid)) INTO result;
 RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.operations_report(p_from date,p_to date) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.operations_can_manage() THEN RAISE EXCEPTION 'Management access required'; END IF;
 IF p_from IS NULL OR p_to IS NULL OR p_to<p_from THEN RAISE EXCEPTION 'Choose a report date range'; END IF;
 RETURN jsonb_build_object(
 'departments',coalesce((SELECT jsonb_agg(x) FROM (SELECT t.department,count(*) total,count(*) FILTER(WHERE t.status='completed') completed,count(*) FILTER(WHERE t.status='needs_attention') issues,count(*) FILTER(WHERE t.status<>'completed' AND (r.has_deadline AND r.due_at<now())) overdue FROM operations_tasks t JOIN operations_rounds r ON r.id=t.round_id JOIN operations_shifts s ON s.id=r.shift_id WHERE s.operation_date BETWEEN p_from AND p_to GROUP BY t.department ORDER BY t.department) x),'[]'::jsonb),
 'employees',coalesce((SELECT jsonb_agg(x) FROM (SELECT a.staff_user_id,a.staff_name,a.initials,count(*) FILTER(WHERE a.status='completed') completions,count(*) FILTER(WHERE a.status='needs_attention') issues FROM operations_actions a JOIN operations_rounds r ON r.id=a.round_id JOIN operations_shifts s ON s.id=r.shift_id WHERE s.operation_date BETWEEN p_from AND p_to AND a.action_kind='staff' GROUP BY a.staff_user_id,a.staff_name,a.initials ORDER BY completions DESC,a.initials) x),'[]'::jsonb),
 'missed',coalesce((SELECT jsonb_agg(x) FROM (SELECT t.department,t.area,t.label,count(*) missed FROM operations_tasks t JOIN operations_rounds r ON r.id=t.round_id JOIN operations_shifts s ON s.id=r.shift_id WHERE s.operation_date BETWEEN p_from AND p_to AND t.status<>'completed' AND ((r.has_deadline AND r.due_at<now()) OR (NOT r.has_deadline AND s.operation_date<(now() AT TIME ZONE 'America/Detroit')::date)) GROUP BY t.department,t.area,t.label ORDER BY missed DESC,t.label LIMIT 30) x),'[]'::jsonb),
 'rounds',jsonb_build_object('total',(SELECT count(*) FROM operations_rounds r JOIN operations_shifts s ON s.id=r.shift_id WHERE s.operation_date BETWEEN p_from AND p_to),'completed',(SELECT count(*) FROM operations_rounds r JOIN operations_shifts s ON s.id=r.shift_id WHERE s.operation_date BETWEEN p_from AND p_to AND completed_at IS NOT NULL),'overdue',(SELECT count(*) FROM operations_rounds r JOIN operations_shifts s ON s.id=r.shift_id WHERE s.operation_date BETWEEN p_from AND p_to AND completed_at IS NULL AND r.has_deadline AND due_at<now() AND EXISTS(SELECT 1 FROM operations_tasks t WHERE t.round_id=r.id)),'average_minutes',(SELECT round(avg(extract(epoch FROM (completed_at-started_at))/60),1) FROM operations_rounds r JOIN operations_shifts s ON s.id=r.shift_id WHERE s.operation_date BETWEEN p_from AND p_to AND completed_at IS NOT NULL)),
 'daily',coalesce((SELECT jsonb_agg(x ORDER BY operation_date,department,initials) FROM (SELECT s.operation_date,t.department,coalesce(t.initials,'Unassigned') initials,count(*) total,count(*) FILTER(WHERE t.status='completed') completed FROM operations_tasks t JOIN operations_rounds r ON r.id=t.round_id JOIN operations_shifts s ON s.id=r.shift_id WHERE s.operation_date BETWEEN p_from AND p_to GROUP BY s.operation_date,t.department,t.initials) x),'[]'::jsonb));
END $$;
