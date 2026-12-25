ALTER TABLE public.operations_inspections ADD COLUMN inspector_name text;
CREATE OR REPLACE FUNCTION public.operations_day(p_date date,p_kind text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE sid uuid; result jsonb;
BEGIN
 IF NOT public.operations_can_work() THEN RAISE EXCEPTION 'Staff access required'; END IF;
 SELECT id INTO sid FROM operations_shifts WHERE operation_date=p_date AND shift_kind=p_kind;
 SELECT jsonb_build_object('now',now(),'can_manage',operations_can_manage(),
 'shift',(SELECT to_jsonb(s) FROM operations_shifts s WHERE id=sid),
 'timetables',(SELECT jsonb_agg(to_jsonb(c) ORDER BY shift_kind) FROM operations_timetables c),
 'rounds',coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY due_at,round_number) FROM operations_rounds r WHERE shift_id=sid),'[]'::jsonb),
 'tasks',coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY sort_order,t.id) FROM operations_tasks t JOIN operations_rounds r ON r.id=t.round_id WHERE r.shift_id=sid),'[]'::jsonb),
 'templates',coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY sort_order,id) FROM operations_templates t WHERE active),'[]'::jsonb),
 'roster',coalesce((SELECT jsonb_agg(x ORDER BY x.name,x.user_id) FROM (SELECT DISTINCT p.user_id,btrim(concat_ws(' ',p.first_name,p.last_name)) name,upper(left(coalesce(p.first_name,''),1)||left(coalesce(p.last_name,''),1)) initials FROM profiles p JOIN user_roles r ON r.user_id=p.user_id WHERE p.merged_into_user_id IS NULL) x),'[]'::jsonb),
 'handoff',coalesce((SELECT jsonb_agg(x ORDER BY x.due_at,x.id) FROM (SELECT t.*,r.label round_label,r.kind round_kind,r.due_at,s.operation_date,s.shift_kind FROM operations_tasks t JOIN operations_rounds r ON r.id=t.round_id JOIN operations_shifts s ON s.id=r.shift_id WHERE t.status<>'completed' AND r.due_at<now() AND s.id IS DISTINCT FROM sid ORDER BY r.due_at,t.id LIMIT 100) x),'[]'::jsonb),
 'handoff_count',(SELECT count(*) FROM operations_tasks t JOIN operations_rounds r ON r.id=t.round_id JOIN operations_shifts s ON s.id=r.shift_id WHERE t.status<>'completed' AND r.due_at<now() AND s.id IS DISTINCT FROM sid)) INTO result;
 RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.operations_inspect_task(p_task uuid,p_version integer,p_outcome text,p_note text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t operations_tasks%ROWTYPE; v_name text;
BEGIN
 IF NOT public.operations_can_manage() THEN RAISE EXCEPTION 'Management access required'; END IF;
 IF p_outcome IS NULL OR p_outcome NOT IN ('passed','redo') OR coalesce(length(btrim(p_note)),0)=0 THEN RAISE EXCEPTION 'Choose an inspection outcome and explanation'; END IF;
 SELECT * INTO t FROM operations_tasks WHERE id=p_task;
 IF NOT FOUND THEN RAISE EXCEPTION 'Task not found'; END IF;
 PERFORM 1 FROM operations_rounds WHERE id=t.round_id FOR UPDATE;
 SELECT * INTO t FROM operations_tasks WHERE id=p_task FOR UPDATE;
 IF t.version IS DISTINCT FROM p_version OR t.status<>'completed' THEN RAISE EXCEPTION 'Inspect the latest completed task'; END IF;
 SELECT btrim(concat_ws(' ',first_name,last_name)) INTO v_name FROM profiles WHERE user_id=auth.uid();
 INSERT INTO operations_inspections(task_id,inspector_id,outcome,note,inspector_name) VALUES(p_task,auth.uid(),p_outcome,btrim(p_note),nullif(v_name,''));
 IF p_outcome='redo' THEN
 UPDATE operations_tasks SET status='needs_attention',issue_note='Redo requested: '||btrim(p_note),completed_at=NULL,version=version+1 WHERE id=p_task;
 UPDATE operations_rounds SET completed_at=NULL WHERE id=t.round_id;
 INSERT INTO operations_actions(task_id,round_id,status,initials,submitted_by,note,action_kind) VALUES(t.id,t.round_id,'needs_attention','MGT',auth.uid(),'Redo requested: '||btrim(p_note),'inspection');
 END IF;
END $$;
CREATE OR REPLACE FUNCTION public.operations_report(p_from date,p_to date) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.operations_can_manage() THEN RAISE EXCEPTION 'Management access required'; END IF;
 IF p_from IS NULL OR p_to IS NULL OR p_to<p_from THEN RAISE EXCEPTION 'Choose a report date range'; END IF;
 RETURN jsonb_build_object(
 'departments',coalesce((SELECT jsonb_agg(x) FROM (SELECT t.department,count(*) total,count(*) FILTER(WHERE t.status='completed') completed,count(*) FILTER(WHERE t.status='needs_attention') issues,count(*) FILTER(WHERE t.status<>'completed' AND r.due_at<now()) overdue FROM operations_tasks t JOIN operations_rounds r ON r.id=t.round_id JOIN operations_shifts s ON s.id=r.shift_id WHERE s.operation_date BETWEEN p_from AND p_to GROUP BY t.department ORDER BY t.department) x),'[]'::jsonb),
 'employees',coalesce((SELECT jsonb_agg(x) FROM (SELECT a.staff_user_id,a.staff_name,a.initials,count(*) FILTER(WHERE a.status='completed') completions,count(*) FILTER(WHERE a.status='needs_attention') issues FROM operations_actions a JOIN operations_rounds r ON r.id=a.round_id JOIN operations_shifts s ON s.id=r.shift_id WHERE s.operation_date BETWEEN p_from AND p_to AND a.action_kind='staff' GROUP BY a.staff_user_id,a.staff_name,a.initials ORDER BY completions DESC,a.initials) x),'[]'::jsonb),
 'missed',coalesce((SELECT jsonb_agg(x) FROM (SELECT t.department,t.area,t.label,count(*) missed FROM operations_tasks t JOIN operations_rounds r ON r.id=t.round_id JOIN operations_shifts s ON s.id=r.shift_id WHERE s.operation_date BETWEEN p_from AND p_to AND t.status<>'completed' AND r.due_at<now() GROUP BY t.department,t.area,t.label ORDER BY missed DESC,t.label LIMIT 30) x),'[]'::jsonb),
 'rounds',jsonb_build_object('total',(SELECT count(*) FROM operations_rounds r JOIN operations_shifts s ON s.id=r.shift_id WHERE s.operation_date BETWEEN p_from AND p_to),'completed',(SELECT count(*) FROM operations_rounds r JOIN operations_shifts s ON s.id=r.shift_id WHERE s.operation_date BETWEEN p_from AND p_to AND completed_at IS NOT NULL),'overdue',(SELECT count(*) FROM operations_rounds r JOIN operations_shifts s ON s.id=r.shift_id WHERE s.operation_date BETWEEN p_from AND p_to AND completed_at IS NULL AND due_at<now() AND EXISTS(SELECT 1 FROM operations_tasks t WHERE t.round_id=r.id)),'average_minutes',(SELECT round(avg(extract(epoch FROM (completed_at-started_at))/60),1) FROM operations_rounds r JOIN operations_shifts s ON s.id=r.shift_id WHERE s.operation_date BETWEEN p_from AND p_to AND completed_at IS NOT NULL)),
 'daily',coalesce((SELECT jsonb_agg(x ORDER BY operation_date,department,initials) FROM (SELECT s.operation_date,t.department,coalesce(t.initials,'Unassigned') initials,count(*) total,count(*) FILTER(WHERE t.status='completed') completed FROM operations_tasks t JOIN operations_rounds r ON r.id=t.round_id JOIN operations_shifts s ON s.id=r.shift_id WHERE s.operation_date BETWEEN p_from AND p_to GROUP BY s.operation_date,t.department,t.initials) x),'[]'::jsonb));
END $$;
