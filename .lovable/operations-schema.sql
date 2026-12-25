-- Shared facility duties are separate from staff payroll clocks.
CREATE FUNCTION public.operations_can_manage() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT public.has_any_role(auth.uid(),ARRAY['super_admin','admin','manager']::public.app_role[]) $$;
CREATE FUNCTION public.operations_can_work() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT public.has_any_role(auth.uid(),ARRAY['super_admin','admin','manager','front_desk']::public.app_role[]) $$;
CREATE TABLE public.operations_templates (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), department text NOT NULL, area text NOT NULL, label text NOT NULL,
 frequency text NOT NULL DEFAULT 'round', active boolean NOT NULL DEFAULT true, sort_order integer NOT NULL DEFAULT 0,
 replaces_id uuid REFERENCES public.operations_templates(id), created_at timestamptz NOT NULL DEFAULT now(), created_by uuid);
CREATE INDEX operations_templates_replaces_idx ON public.operations_templates(replaces_id);
CREATE INDEX operations_templates_active_idx ON public.operations_templates(active,department,sort_order);
CREATE TABLE public.operations_timetables (shift_kind text PRIMARY KEY, start_time time, end_time time, round_times time[], updated_at timestamptz NOT NULL DEFAULT now(), updated_by uuid);
INSERT INTO public.operations_timetables(shift_kind) VALUES ('opening'),('closing');
CREATE TABLE public.operations_shifts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), operation_date date NOT NULL, shift_kind text NOT NULL,
 starts_at timestamptz NOT NULL, ends_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), created_by uuid,
 UNIQUE(operation_date,shift_kind));
CREATE INDEX operations_shifts_date_idx ON public.operations_shifts(operation_date DESC,shift_kind);
CREATE TABLE public.operations_rounds (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), shift_id uuid NOT NULL REFERENCES public.operations_shifts(id),
 kind text NOT NULL, round_number integer NOT NULL DEFAULT 0, label text NOT NULL, due_at timestamptz NOT NULL,
 started_at timestamptz, completed_at timestamptz, appointment_id uuid REFERENCES public.spa_appointments(id),
 UNIQUE(shift_id,kind,round_number));
CREATE INDEX operations_rounds_shift_idx ON public.operations_rounds(shift_id,due_at);
CREATE INDEX operations_rounds_appointment_idx ON public.operations_rounds(appointment_id);
CREATE TABLE public.operations_tasks (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), round_id uuid NOT NULL REFERENCES public.operations_rounds(id),
 template_id uuid NOT NULL REFERENCES public.operations_templates(id), department text NOT NULL, area text NOT NULL, label text NOT NULL,
 sort_order integer NOT NULL DEFAULT 0, status text NOT NULL DEFAULT 'pending', initials text, staff_user_id uuid, staff_name text,
 completed_at timestamptz, issue_note text, version integer NOT NULL DEFAULT 0, UNIQUE(round_id,template_id));
CREATE INDEX operations_tasks_round_idx ON public.operations_tasks(round_id,sort_order,id);
CREATE INDEX operations_tasks_template_idx ON public.operations_tasks(template_id);
CREATE INDEX operations_tasks_staff_idx ON public.operations_tasks(staff_user_id);
CREATE INDEX operations_tasks_status_idx ON public.operations_tasks(status,round_id);
CREATE TABLE public.operations_actions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), task_id uuid NOT NULL REFERENCES public.operations_tasks(id),
 round_id uuid NOT NULL REFERENCES public.operations_rounds(id), status text NOT NULL, initials text NOT NULL,
 staff_user_id uuid, staff_name text, submitted_by uuid NOT NULL, note text, action_kind text NOT NULL DEFAULT 'staff',
 recorded_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX operations_actions_task_idx ON public.operations_actions(task_id,recorded_at DESC,id);
CREATE INDEX operations_actions_round_idx ON public.operations_actions(round_id,recorded_at DESC,id);
CREATE INDEX operations_actions_staff_idx ON public.operations_actions(staff_user_id,recorded_at DESC,id);
CREATE INDEX operations_actions_submitter_idx ON public.operations_actions(submitted_by);
CREATE TABLE public.operations_inspections (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), task_id uuid NOT NULL REFERENCES public.operations_tasks(id),
 inspector_id uuid NOT NULL, outcome text NOT NULL, note text NOT NULL, recorded_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX operations_inspections_task_idx ON public.operations_inspections(task_id,recorded_at DESC,id);
CREATE INDEX operations_inspections_inspector_idx ON public.operations_inspections(inspector_id);
GRANT SELECT ON public.operations_templates TO authenticated;
GRANT ALL ON public.operations_templates TO service_role;
ALTER TABLE public.operations_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY operations_templates_read ON public.operations_templates FOR SELECT TO authenticated USING ((select public.operations_can_work()));
GRANT SELECT ON public.operations_timetables TO authenticated;
GRANT ALL ON public.operations_timetables TO service_role;
ALTER TABLE public.operations_timetables ENABLE ROW LEVEL SECURITY;
CREATE POLICY operations_timetables_read ON public.operations_timetables FOR SELECT TO authenticated USING ((select public.operations_can_work()));
GRANT SELECT ON public.operations_shifts TO authenticated;
GRANT ALL ON public.operations_shifts TO service_role;
ALTER TABLE public.operations_shifts ENABLE ROW LEVEL SECURITY;
CREATE POLICY operations_shifts_read ON public.operations_shifts FOR SELECT TO authenticated USING ((select public.operations_can_work()));
GRANT SELECT ON public.operations_rounds TO authenticated;
GRANT ALL ON public.operations_rounds TO service_role;
ALTER TABLE public.operations_rounds ENABLE ROW LEVEL SECURITY;
CREATE POLICY operations_rounds_read ON public.operations_rounds FOR SELECT TO authenticated USING ((select public.operations_can_work()));
GRANT SELECT ON public.operations_tasks TO authenticated;
GRANT ALL ON public.operations_tasks TO service_role;
ALTER TABLE public.operations_tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY operations_tasks_read ON public.operations_tasks FOR SELECT TO authenticated USING ((select public.operations_can_work()));
GRANT SELECT ON public.operations_actions TO authenticated;
GRANT ALL ON public.operations_actions TO service_role;
ALTER TABLE public.operations_actions ENABLE ROW LEVEL SECURITY;
CREATE POLICY operations_actions_read ON public.operations_actions FOR SELECT TO authenticated USING ((select public.operations_can_work()));
GRANT SELECT ON public.operations_inspections TO authenticated;
GRANT ALL ON public.operations_inspections TO service_role;
ALTER TABLE public.operations_inspections ENABLE ROW LEVEL SECURITY;
CREATE POLICY operations_inspections_read ON public.operations_inspections FOR SELECT TO authenticated USING ((select public.operations_can_manage()));

CREATE FUNCTION public.operations_save_template(p_id uuid,p_department text,p_area text,p_label text,p_frequency text,p_active boolean DEFAULT true) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid; v_sort integer;
BEGIN
 IF NOT public.operations_can_manage() THEN RAISE EXCEPTION 'Management access required'; END IF;
 IF p_department NOT IN ('Front Desk & Lobby','Gym & Studios','Wet Spa & Locker Rooms','Storm Café & Kitchen','Laundry & Towels','Spa Aella & Therapists') OR length(btrim(p_area))=0 OR length(btrim(p_label))=0 OR p_frequency NOT IN ('round','opening','closing','preparation','therapist','between') THEN RAISE EXCEPTION 'Choose department, area, task and frequency'; END IF;
 IF p_id IS NOT NULL THEN SELECT sort_order INTO v_sort FROM operations_templates WHERE id=p_id FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Task template not found'; END IF; UPDATE operations_templates SET active=false WHERE id=p_id; END IF;
 INSERT INTO operations_templates(department,area,label,frequency,active,replaces_id,created_by,sort_order) VALUES(p_department,btrim(p_area),btrim(p_label),p_frequency,p_active,p_id,auth.uid(),coalesce(v_sort,10000)) RETURNING id INTO v_id; RETURN v_id;
END $$;
CREATE FUNCTION public.operations_save_timetable(p_kind text,p_start time,p_end time,p_rounds time[]) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF NOT public.operations_can_manage() THEN RAISE EXCEPTION 'Management access required'; END IF;
 IF p_kind NOT IN ('opening','closing') OR p_start IS NULL OR p_end IS NULL OR p_end<=p_start OR array_length(p_rounds,1) IS DISTINCT FROM 5 OR EXISTS(SELECT 1 FROM unnest(p_rounds) t WHERE t IS NULL OR t<p_start OR t>p_end) OR p_rounds[1]>=p_rounds[2] OR p_rounds[2]>=p_rounds[3] OR p_rounds[3]>=p_rounds[4] OR p_rounds[4]>=p_rounds[5] THEN RAISE EXCEPTION 'Set five increasing round deadlines within the shift'; END IF;
 UPDATE operations_timetables SET start_time=p_start,end_time=p_end,round_times=p_rounds,updated_at=now(),updated_by=auth.uid() WHERE shift_kind=p_kind;
END $$;
CREATE FUNCTION public.operations_fill_round(p_round uuid,p_frequency text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=public AS $$
 INSERT INTO operations_tasks(round_id,template_id,department,area,label,sort_order)
 SELECT p_round,id,department,area,label,sort_order FROM operations_templates WHERE active AND frequency=p_frequency ON CONFLICT DO NOTHING;
$$;
CREATE FUNCTION public.operations_open_shift(p_date date,p_kind text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE cfg operations_timetables%ROWTYPE; sid uuid; rid uuid; i integer;
BEGIN
 IF NOT public.operations_can_work() THEN RAISE EXCEPTION 'Staff access required'; END IF;
 IF p_date IS NULL OR p_kind NOT IN ('opening','closing') THEN RAISE EXCEPTION 'Choose a date and shift'; END IF;
 SELECT * INTO cfg FROM operations_timetables WHERE shift_kind=p_kind;
 IF cfg.start_time IS NULL THEN RAISE EXCEPTION 'Management must save the shift timetable first'; END IF;
 INSERT INTO operations_shifts(operation_date,shift_kind,starts_at,ends_at,created_by) VALUES(p_date,p_kind,(p_date+cfg.start_time) AT TIME ZONE 'America/Detroit',(p_date+cfg.end_time) AT TIME ZONE 'America/Detroit',auth.uid()) ON CONFLICT DO NOTHING RETURNING id INTO sid;
 IF sid IS NULL THEN SELECT id INTO sid FROM operations_shifts WHERE operation_date=p_date AND shift_kind=p_kind; RETURN sid; END IF;
 FOR i IN 1..5 LOOP INSERT INTO operations_rounds(shift_id,kind,round_number,label,due_at) VALUES(sid,'round',i,'Round '||i,(p_date+cfg.round_times[i]) AT TIME ZONE 'America/Detroit') RETURNING id INTO rid; PERFORM operations_fill_round(rid,'round'); END LOOP;
 INSERT INTO operations_rounds(shift_id,kind,label,due_at) VALUES(sid,'opening','Opening', (p_date+cfg.start_time) AT TIME ZONE 'America/Detroit') RETURNING id INTO rid; PERFORM operations_fill_round(rid,'opening');
 INSERT INTO operations_rounds(shift_id,kind,label,due_at) VALUES(sid,'closing','Closing',(p_date+cfg.end_time) AT TIME ZONE 'America/Detroit') RETURNING id INTO rid; PERFORM operations_fill_round(rid,'closing'); RETURN sid;
END $$;
CREATE FUNCTION public.operations_begin_round(p_round uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN IF NOT public.operations_can_work() THEN RAISE EXCEPTION 'Staff access required'; END IF; UPDATE operations_rounds SET started_at=coalesce(started_at,now()) WHERE id=p_round; IF NOT FOUND THEN RAISE EXCEPTION 'Round not found'; END IF; END $$;
CREATE FUNCTION public.operations_add_round(p_shift uuid,p_due timestamptz) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s operations_shifts%ROWTYPE; n integer; rid uuid;
BEGIN
 IF NOT public.operations_can_work() THEN RAISE EXCEPTION 'Staff access required'; END IF;
 SELECT * INTO s FROM operations_shifts WHERE id=p_shift FOR UPDATE;
 IF NOT FOUND OR p_due IS NULL OR p_due<s.starts_at OR p_due>s.ends_at THEN RAISE EXCEPTION 'Choose a deadline within this shift'; END IF;
 SELECT coalesce(max(round_number),0)+1 INTO n FROM operations_rounds WHERE shift_id=p_shift AND kind='round'; IF n>20 THEN RAISE EXCEPTION 'This shift already has 20 rounds'; END IF;
 INSERT INTO operations_rounds(shift_id,kind,round_number,label,due_at) VALUES(p_shift,'round',n,'Round '||n,p_due) RETURNING id INTO rid; PERFORM operations_fill_round(rid,'round'); RETURN rid;
END $$;
CREATE FUNCTION public.operations_record_task(p_task uuid,p_version integer,p_status text,p_initials text,p_staff uuid DEFAULT NULL,p_note text DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t operations_tasks%ROWTYPE; v_name text; v_initials text;
BEGIN
 IF NOT public.operations_can_work() THEN RAISE EXCEPTION 'Staff access required'; END IF;
 v_initials:=upper(btrim(p_initials));
 IF v_initials IS NULL OR v_initials !~ '^[A-Z]{1,8}$' THEN RAISE EXCEPTION 'Enter your staff initials for this task'; END IF;
 IF p_status IS NULL OR p_status NOT IN ('pending','completed','needs_attention') THEN RAISE EXCEPTION 'Invalid task outcome'; END IF;
 IF p_status='needs_attention' AND coalesce(length(btrim(p_note)),0)=0 THEN RAISE EXCEPTION 'Explain what needs attention'; END IF;
 SELECT * INTO t FROM operations_tasks WHERE id=p_task;
 IF NOT FOUND THEN RAISE EXCEPTION 'Task not found'; END IF;
 -- Serialize updates across the entire round before the task to avoid lost round completion.
 PERFORM 1 FROM operations_rounds WHERE id=t.round_id FOR UPDATE;
 SELECT * INTO t FROM operations_tasks WHERE id=p_task FOR UPDATE;
 IF t.version IS DISTINCT FROM p_version THEN RAISE EXCEPTION 'This task changed on another device. Refresh and check its latest status'; END IF;
 IF p_staff IS NOT NULL THEN
 SELECT btrim(concat_ws(' ',p.first_name,p.last_name)) INTO v_name FROM profiles p WHERE p.user_id=p_staff AND EXISTS(SELECT 1 FROM user_roles r WHERE r.user_id=p_staff);
 IF NOT FOUND THEN RAISE EXCEPTION 'Choose a staff member from the roster'; END IF;
 END IF;
 INSERT INTO operations_actions(task_id,round_id,status,initials,staff_user_id,staff_name,submitted_by,note) VALUES(t.id,t.round_id,p_status,v_initials,p_staff,v_name,auth.uid(),nullif(btrim(p_note),''));
 UPDATE operations_tasks SET status=p_status,initials=v_initials,staff_user_id=p_staff,staff_name=v_name,completed_at=CASE WHEN p_status='completed' THEN now() END,issue_note=CASE WHEN p_status='needs_attention' THEN btrim(p_note) END,version=version+1 WHERE id=t.id;
 UPDATE operations_rounds SET started_at=coalesce(started_at,now()),completed_at=CASE WHEN NOT EXISTS(SELECT 1 FROM operations_tasks WHERE round_id=t.round_id AND status<>'completed') THEN now() END WHERE id=t.round_id;
END $$;
CREATE FUNCTION public.operations_inspect_task(p_task uuid,p_version integer,p_outcome text,p_note text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t operations_tasks%ROWTYPE;
BEGIN
 IF NOT public.operations_can_manage() THEN RAISE EXCEPTION 'Management access required'; END IF;
 IF p_outcome IS NULL OR p_outcome NOT IN ('passed','redo') OR coalesce(length(btrim(p_note)),0)=0 THEN RAISE EXCEPTION 'Choose an inspection outcome and explanation'; END IF;
 SELECT * INTO t FROM operations_tasks WHERE id=p_task;
 IF NOT FOUND THEN RAISE EXCEPTION 'Task not found'; END IF;
 PERFORM 1 FROM operations_rounds WHERE id=t.round_id FOR UPDATE;
 SELECT * INTO t FROM operations_tasks WHERE id=p_task FOR UPDATE;
 IF t.version IS DISTINCT FROM p_version OR t.status<>'completed' THEN RAISE EXCEPTION 'Inspect the latest completed task'; END IF;
 INSERT INTO operations_inspections(task_id,inspector_id,outcome,note) VALUES(p_task,auth.uid(),p_outcome,btrim(p_note));
 IF p_outcome='redo' THEN
 UPDATE operations_tasks SET status='needs_attention',issue_note='Redo requested: '||btrim(p_note),completed_at=NULL,version=version+1 WHERE id=p_task;
 UPDATE operations_rounds SET completed_at=NULL WHERE id=t.round_id;
 INSERT INTO operations_actions(task_id,round_id,status,initials,submitted_by,note,action_kind) VALUES(t.id,t.round_id,'needs_attention','MGT',auth.uid(),'Redo requested: '||btrim(p_note),'inspection');
 END IF;
END $$;
CREATE FUNCTION public.operations_sync_appointments(p_shift uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s operations_shifts%ROWTYPE; a record; f text; rid uuid; n integer;
BEGIN
 IF NOT public.operations_can_work() THEN RAISE EXCEPTION 'Staff access required'; END IF;
 SELECT * INTO s FROM operations_shifts WHERE id=p_shift FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Shift not found'; END IF;
 FOR a IN SELECT id,service_name,appointment_time,duration_minutes FROM spa_appointments WHERE appointment_date=s.operation_date AND status NOT IN ('cancelled','no_show') AND (appointment_date+appointment_time) AT TIME ZONE 'America/Detroit'>=s.starts_at AND (appointment_date+appointment_time) AT TIME ZONE 'America/Detroit'<s.ends_at ORDER BY appointment_time,id LOOP
 FOREACH f IN ARRAY ARRAY['preparation','therapist','between'] LOOP
 IF NOT EXISTS(SELECT 1 FROM operations_rounds WHERE shift_id=p_shift AND kind=f AND appointment_id=a.id) THEN
 SELECT coalesce(max(round_number),0)+1 INTO n FROM operations_rounds WHERE shift_id=p_shift AND kind=f;
 INSERT INTO operations_rounds(shift_id,kind,round_number,label,due_at,appointment_id) VALUES(p_shift,f,n,a.service_name||' · '||to_char(a.appointment_time,'HH12:MI AM')||' · '||f,(s.operation_date+a.appointment_time) AT TIME ZONE 'America/Detroit' + CASE WHEN f='between' THEN make_interval(mins=>a.duration_minutes) ELSE interval '0 minutes' END,a.id) RETURNING id INTO rid;
 PERFORM operations_fill_round(rid,f);
 END IF; END LOOP; END LOOP;
END $$;
CREATE FUNCTION public.operations_day(p_date date,p_kind text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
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
 'handoff',coalesce((SELECT jsonb_agg(x ORDER BY x.due_at,x.id) FROM (SELECT t.*,r.label round_label,r.due_at,s.operation_date,s.shift_kind FROM operations_tasks t JOIN operations_rounds r ON r.id=t.round_id JOIN operations_shifts s ON s.id=r.shift_id WHERE t.status<>'completed' AND r.due_at<now() AND s.id IS DISTINCT FROM sid ORDER BY r.due_at,t.id LIMIT 100) x),'[]'::jsonb),
 'handoff_count',(SELECT count(*) FROM operations_tasks t JOIN operations_rounds r ON r.id=t.round_id JOIN operations_shifts s ON s.id=r.shift_id WHERE t.status<>'completed' AND r.due_at<now() AND s.id IS DISTINCT FROM sid)) INTO result;
 RETURN result;
END $$;
CREATE FUNCTION public.operations_history(p_task uuid DEFAULT NULL,p_offset integer DEFAULT 0,p_limit integer DEFAULT 30) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.operations_can_manage() THEN RAISE EXCEPTION 'Management access required'; END IF;
 RETURN jsonb_build_object('total',(SELECT count(*) FROM operations_actions WHERE p_task IS NULL OR task_id=p_task),
 'actions',coalesce((SELECT jsonb_agg(x ORDER BY x.recorded_at DESC,x.id DESC) FROM (SELECT a.*,t.label,t.department,t.area,r.label round_label,s.operation_date,s.shift_kind FROM operations_actions a JOIN operations_tasks t ON t.id=a.task_id JOIN operations_rounds r ON r.id=a.round_id JOIN operations_shifts s ON s.id=r.shift_id WHERE p_task IS NULL OR a.task_id=p_task ORDER BY a.recorded_at DESC,a.id DESC LIMIT least(greatest(p_limit,1),100) OFFSET greatest(p_offset,0)) x),'[]'::jsonb),
 'inspections',coalesce((SELECT jsonb_agg(x ORDER BY x.recorded_at DESC,x.id DESC) FROM (SELECT i.*,t.label FROM operations_inspections i JOIN operations_tasks t ON t.id=i.task_id WHERE p_task IS NULL OR i.task_id=p_task ORDER BY i.recorded_at DESC,i.id DESC LIMIT least(greatest(p_limit,1),100) OFFSET greatest(p_offset,0)) x),'[]'::jsonb),
 'inspection_total',(SELECT count(*) FROM operations_inspections WHERE p_task IS NULL OR task_id=p_task));
END $$;
CREATE FUNCTION public.operations_report(p_from date,p_to date) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.operations_can_manage() THEN RAISE EXCEPTION 'Management access required'; END IF;
 IF p_from IS NULL OR p_to IS NULL OR p_to<p_from THEN RAISE EXCEPTION 'Choose a report date range'; END IF;
 RETURN jsonb_build_object(
 'departments',coalesce((SELECT jsonb_agg(x) FROM (SELECT t.department,count(*) total,count(*) FILTER(WHERE t.status='completed') completed,count(*) FILTER(WHERE t.status='needs_attention') issues,count(*) FILTER(WHERE t.status<>'completed' AND r.due_at<now()) overdue FROM operations_tasks t JOIN operations_rounds r ON r.id=t.round_id JOIN operations_shifts s ON s.id=r.shift_id WHERE s.operation_date BETWEEN p_from AND p_to GROUP BY t.department ORDER BY t.department) x),'[]'::jsonb),
 'employees',coalesce((SELECT jsonb_agg(x) FROM (SELECT a.staff_user_id,a.staff_name,a.initials,count(*) FILTER(WHERE a.status='completed') completions,count(*) FILTER(WHERE a.status='needs_attention') issues FROM operations_actions a JOIN operations_rounds r ON r.id=a.round_id JOIN operations_shifts s ON s.id=r.shift_id WHERE s.operation_date BETWEEN p_from AND p_to AND a.action_kind='staff' GROUP BY a.staff_user_id,a.staff_name,a.initials ORDER BY completions DESC,a.initials) x),'[]'::jsonb),
 'missed',coalesce((SELECT jsonb_agg(x) FROM (SELECT t.department,t.area,t.label,count(*) missed FROM operations_tasks t JOIN operations_rounds r ON r.id=t.round_id JOIN operations_shifts s ON s.id=r.shift_id WHERE s.operation_date BETWEEN p_from AND p_to AND t.status<>'completed' AND r.due_at<now() GROUP BY t.department,t.area,t.label ORDER BY missed DESC,t.label LIMIT 30) x),'[]'::jsonb),
 'rounds',jsonb_build_object('total',(SELECT count(*) FROM operations_rounds r JOIN operations_shifts s ON s.id=r.shift_id WHERE s.operation_date BETWEEN p_from AND p_to),'completed',(SELECT count(*) FROM operations_rounds r JOIN operations_shifts s ON s.id=r.shift_id WHERE s.operation_date BETWEEN p_from AND p_to AND completed_at IS NOT NULL),'overdue',(SELECT count(*) FROM operations_rounds r JOIN operations_shifts s ON s.id=r.shift_id WHERE s.operation_date BETWEEN p_from AND p_to AND completed_at IS NULL AND due_at<now()),'average_minutes',(SELECT round(avg(extract(epoch FROM (completed_at-started_at))/60),1) FROM operations_rounds r JOIN operations_shifts s ON s.id=r.shift_id WHERE s.operation_date BETWEEN p_from AND p_to AND completed_at IS NOT NULL)),
 'daily',coalesce((SELECT jsonb_agg(x ORDER BY operation_date,department,initials) FROM (SELECT s.operation_date,t.department,coalesce(t.initials,'Unassigned') initials,count(*) total,count(*) FILTER(WHERE t.status='completed') completed FROM operations_tasks t JOIN operations_rounds r ON r.id=t.round_id JOIN operations_shifts s ON s.id=r.shift_id WHERE s.operation_date BETWEEN p_from AND p_to GROUP BY s.operation_date,t.department,t.initials) x),'[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.operations_can_manage() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.operations_can_manage() TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.operations_can_work() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.operations_can_work() TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.operations_save_template(uuid,text,text,text,text,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.operations_save_template(uuid,text,text,text,text,boolean) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.operations_save_timetable(text,time,time,time[]) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.operations_save_timetable(text,time,time,time[]) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.operations_fill_round(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.operations_fill_round(uuid,text) TO service_role;
REVOKE ALL ON FUNCTION public.operations_open_shift(date,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.operations_open_shift(date,text) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.operations_begin_round(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.operations_begin_round(uuid) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.operations_add_round(uuid,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.operations_add_round(uuid,timestamptz) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.operations_record_task(uuid,integer,text,text,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.operations_record_task(uuid,integer,text,text,uuid,text) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.operations_inspect_task(uuid,integer,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.operations_inspect_task(uuid,integer,text,text) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.operations_sync_appointments(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.operations_sync_appointments(uuid) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.operations_day(date,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.operations_day(date,text) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.operations_history(uuid,integer,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.operations_history(uuid,integer,integer) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.operations_report(date,date) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.operations_report(date,date) TO authenticated,service_role;
ALTER PUBLICATION supabase_realtime ADD TABLE public.operations_tasks;
ALTER PUBLICATION supabase_realtime ADD TABLE public.operations_rounds;
ALTER PUBLICATION supabase_realtime ADD TABLE public.operations_shifts;
INSERT INTO public.operations_templates(department,area,label,sort_order) VALUES
('Front Desk & Lobby','Reception','Check uniform',0),
('Front Desk & Lobby','Reception','Clean front desk',1),
('Front Desk & Lobby','Reception','Put away personal belongings',2),
('Front Desk & Lobby','Reception','Check and replenish front desk supplies',3),
('Front Desk & Lobby','Entrance','Check entrance mats',4),
('Front Desk & Lobby','Entrance','Remove entrance salt',5),
('Front Desk & Lobby','Entrance','Remove entrance dirt',6),
('Front Desk & Lobby','Lobby','Clean lobby floors',7),
('Front Desk & Lobby','Lobby','Check lobby furniture',8),
('Front Desk & Lobby','Lobby','Remove abandoned bottles',9),
('Front Desk & Lobby','Lobby','Empty lobby garbage',10),
('Gym & Studios','Equipment & gym floor','Return weights to their racks',11),
('Gym & Studios','Equipment & gym floor','Organize attachments',12),
('Gym & Studios','Equipment & gym floor','Organize gym mats',13),
('Gym & Studios','Equipment & gym floor','Clean dirty equipment',14),
('Gym & Studios','Equipment & gym floor','Remove hair from exercise machines',15),
('Gym & Studios','Equipment & gym floor','Check equipment wipe dispensers',16),
('Gym & Studios','Equipment & gym floor','Replenish equipment wipes',17),
('Gym & Studios','Equipment & gym floor','Vacuum all gym areas thoroughly',18),
('Gym & Studios','Equipment & gym floor','Vacuum underneath machines',19),
('Gym & Studios','Equipment & gym floor','Clean gym mirrors',20),
('Gym & Studios','Equipment & gym floor','Remove abandoned belongings',21),
('Gym & Studios','Reformer studio','Vacuum reformer studio',22),
('Gym & Studios','Reformer studio','Use small vacuum underneath every reformer',23),
('Gym & Studios','Reformer studio','Organize reformer equipment',24),
('Gym & Studios','Reformer studio','Reset reformer studio',25),
('Gym & Studios','Mat studio','Vacuum mat studio',26),
('Gym & Studios','Mat studio','Organize mat studio equipment',27),
('Gym & Studios','Mat studio','Reset mat studio',28),
('Wet Spa & Locker Rooms','Wet spa amenities','Check wet spa amenities',29),
('Wet Spa & Locker Rooms','Wet spa amenities','Remove hair in wet spa',30),
('Wet Spa & Locker Rooms','Wet spa amenities','Replenish clean towels',31),
('Wet Spa & Locker Rooms','Wet spa amenities','Check hydration station',32),
('Wet Spa & Locker Rooms','Wet spa amenities','Replenish snacks',33),
('Wet Spa & Locker Rooms','Wet spa amenities','Empty wet spa garbage',34),
('Wet Spa & Locker Rooms','Black Locker Room','Check locker room cleanliness',35),
('Wet Spa & Locker Rooms','Black Locker Room','Clean sinks',36),
('Wet Spa & Locker Rooms','Black Locker Room','Clean showers',37),
('Wet Spa & Locker Rooms','Black Locker Room','Clean mirrors',38),
('Wet Spa & Locker Rooms','Black Locker Room','Remove hair',39),
('Wet Spa & Locker Rooms','Black Locker Room','Replenish shower products',40),
('Wet Spa & Locker Rooms','Black Locker Room','Replenish toothbrushes',41),
('Wet Spa & Locker Rooms','Black Locker Room','Replenish loofahs',42),
('Wet Spa & Locker Rooms','Black Locker Room','Replenish clean towels',43),
('Wet Spa & Locker Rooms','Black Locker Room','Empty garbage',44),
('Wet Spa & Locker Rooms','White Locker Room','Check locker room cleanliness',45),
('Wet Spa & Locker Rooms','White Locker Room','Clean sinks',46),
('Wet Spa & Locker Rooms','White Locker Room','Clean showers',47),
('Wet Spa & Locker Rooms','White Locker Room','Clean mirrors',48),
('Wet Spa & Locker Rooms','White Locker Room','Remove hair',49),
('Wet Spa & Locker Rooms','White Locker Room','Replenish shower products',50),
('Wet Spa & Locker Rooms','White Locker Room','Replenish toothbrushes',51),
('Wet Spa & Locker Rooms','White Locker Room','Replenish loofahs',52),
('Wet Spa & Locker Rooms','White Locker Room','Replenish clean towels',53),
('Wet Spa & Locker Rooms','White Locker Room','Empty garbage',54),
('Wet Spa & Locker Rooms','Green Locker Room','Check locker room cleanliness',55),
('Wet Spa & Locker Rooms','Green Locker Room','Clean sinks',56),
('Wet Spa & Locker Rooms','Green Locker Room','Clean showers',57),
('Wet Spa & Locker Rooms','Green Locker Room','Clean mirrors',58),
('Wet Spa & Locker Rooms','Green Locker Room','Remove hair',59),
('Wet Spa & Locker Rooms','Green Locker Room','Replenish shower products',60),
('Wet Spa & Locker Rooms','Green Locker Room','Replenish toothbrushes',61),
('Wet Spa & Locker Rooms','Green Locker Room','Replenish loofahs',62),
('Wet Spa & Locker Rooms','Green Locker Room','Replenish clean towels',63),
('Wet Spa & Locker Rooms','Green Locker Room','Empty garbage',64),
('Spa Aella & Therapists','Spa Aella Restroom 1','Clean toilet',65),
('Spa Aella & Therapists','Spa Aella Restroom 1','Clean toilet seat',66),
('Spa Aella & Therapists','Spa Aella Restroom 1','Clean sink',67),
('Spa Aella & Therapists','Spa Aella Restroom 1','Clean counter',68),
('Spa Aella & Therapists','Spa Aella Restroom 1','Clean mirror',69),
('Spa Aella & Therapists','Spa Aella Restroom 1','Check and replenish toilet paper',70),
('Spa Aella & Therapists','Spa Aella Restroom 1','Check backup toilet paper',71),
('Spa Aella & Therapists','Spa Aella Restroom 1','Replenish tissues',72),
('Spa Aella & Therapists','Spa Aella Restroom 1','Replenish soap',73),
('Spa Aella & Therapists','Spa Aella Restroom 1','Replenish lotion',74),
('Spa Aella & Therapists','Spa Aella Restroom 1','Clean floor',75),
('Spa Aella & Therapists','Spa Aella Restroom 1','Empty garbage',76),
('Spa Aella & Therapists','Spa Aella Restroom 2','Clean toilet',77),
('Spa Aella & Therapists','Spa Aella Restroom 2','Clean toilet seat',78),
('Spa Aella & Therapists','Spa Aella Restroom 2','Clean sink',79),
('Spa Aella & Therapists','Spa Aella Restroom 2','Clean counter',80),
('Spa Aella & Therapists','Spa Aella Restroom 2','Clean mirror',81),
('Spa Aella & Therapists','Spa Aella Restroom 2','Check and replenish toilet paper',82),
('Spa Aella & Therapists','Spa Aella Restroom 2','Check backup toilet paper',83),
('Spa Aella & Therapists','Spa Aella Restroom 2','Replenish tissues',84),
('Spa Aella & Therapists','Spa Aella Restroom 2','Replenish soap',85),
('Spa Aella & Therapists','Spa Aella Restroom 2','Replenish lotion',86),
('Spa Aella & Therapists','Spa Aella Restroom 2','Clean floor',87),
('Spa Aella & Therapists','Spa Aella Restroom 2','Empty garbage',88),
('Gym & Studios','Gym Restroom 1','Clean toilet',89),
('Gym & Studios','Gym Restroom 1','Clean toilet seat',90),
('Gym & Studios','Gym Restroom 1','Clean sink',91),
('Gym & Studios','Gym Restroom 1','Clean counter',92),
('Gym & Studios','Gym Restroom 1','Clean mirror',93),
('Gym & Studios','Gym Restroom 1','Check and replenish toilet paper',94),
('Gym & Studios','Gym Restroom 1','Check backup toilet paper',95),
('Gym & Studios','Gym Restroom 1','Replenish tissues',96),
('Gym & Studios','Gym Restroom 1','Replenish soap',97),
('Gym & Studios','Gym Restroom 1','Replenish lotion',98),
('Gym & Studios','Gym Restroom 1','Clean floor',99),
('Gym & Studios','Gym Restroom 1','Empty garbage',100),
('Gym & Studios','Gym Restroom 2','Clean toilet',101),
('Gym & Studios','Gym Restroom 2','Clean toilet seat',102),
('Gym & Studios','Gym Restroom 2','Clean sink',103),
('Gym & Studios','Gym Restroom 2','Clean counter',104),
('Gym & Studios','Gym Restroom 2','Clean mirror',105),
('Gym & Studios','Gym Restroom 2','Check and replenish toilet paper',106),
('Gym & Studios','Gym Restroom 2','Check backup toilet paper',107),
('Gym & Studios','Gym Restroom 2','Replenish tissues',108),
('Gym & Studios','Gym Restroom 2','Replenish soap',109),
('Gym & Studios','Gym Restroom 2','Replenish lotion',110),
('Gym & Studios','Gym Restroom 2','Clean floor',111),
('Gym & Studios','Gym Restroom 2','Empty garbage',112),
('Wet Spa & Locker Rooms','Wet Spa Restroom 1','Clean toilet',113),
('Wet Spa & Locker Rooms','Wet Spa Restroom 1','Clean toilet seat',114),
('Wet Spa & Locker Rooms','Wet Spa Restroom 1','Clean sink',115),
('Wet Spa & Locker Rooms','Wet Spa Restroom 1','Clean counter',116),
('Wet Spa & Locker Rooms','Wet Spa Restroom 1','Clean mirror',117),
('Wet Spa & Locker Rooms','Wet Spa Restroom 1','Check and replenish toilet paper',118),
('Wet Spa & Locker Rooms','Wet Spa Restroom 1','Check backup toilet paper',119),
('Wet Spa & Locker Rooms','Wet Spa Restroom 1','Replenish tissues',120),
('Wet Spa & Locker Rooms','Wet Spa Restroom 1','Replenish soap',121),
('Wet Spa & Locker Rooms','Wet Spa Restroom 1','Replenish lotion',122),
('Wet Spa & Locker Rooms','Wet Spa Restroom 1','Clean floor',123),
('Wet Spa & Locker Rooms','Wet Spa Restroom 1','Empty garbage',124),
('Wet Spa & Locker Rooms','Wet Spa Restroom 2','Clean toilet',125),
('Wet Spa & Locker Rooms','Wet Spa Restroom 2','Clean toilet seat',126),
('Wet Spa & Locker Rooms','Wet Spa Restroom 2','Clean sink',127),
('Wet Spa & Locker Rooms','Wet Spa Restroom 2','Clean counter',128),
('Wet Spa & Locker Rooms','Wet Spa Restroom 2','Clean mirror',129),
('Wet Spa & Locker Rooms','Wet Spa Restroom 2','Check and replenish toilet paper',130),
('Wet Spa & Locker Rooms','Wet Spa Restroom 2','Check backup toilet paper',131),
('Wet Spa & Locker Rooms','Wet Spa Restroom 2','Replenish tissues',132),
('Wet Spa & Locker Rooms','Wet Spa Restroom 2','Replenish soap',133),
('Wet Spa & Locker Rooms','Wet Spa Restroom 2','Replenish lotion',134),
('Wet Spa & Locker Rooms','Wet Spa Restroom 2','Clean floor',135),
('Wet Spa & Locker Rooms','Wet Spa Restroom 2','Empty garbage',136),
('Storm Café & Kitchen','Kitchen','Clean kitchen counters',137),
('Storm Café & Kitchen','Kitchen','Wash dishes',138),
('Storm Café & Kitchen','Kitchen','Clean kitchen sink',139),
('Storm Café & Kitchen','Kitchen','Check smoothie bags',140),
('Storm Café & Kitchen','Kitchen','Replenish protein',141),
('Storm Café & Kitchen','Kitchen','Empty kitchen garbage',142),
('Storm Café & Kitchen','Coffee & juice bar','Clean coffee machine',143),
('Storm Café & Kitchen','Coffee & juice bar','Clean syrup spills',144),
('Storm Café & Kitchen','Coffee & juice bar','Clean blenders',145),
('Storm Café & Kitchen','Coffee & juice bar','Clean juice bar',146),
('Storm Café & Kitchen','Coffee & juice bar','Replenish cups',147),
('Storm Café & Kitchen','Coffee & juice bar','Replenish lids',148),
('Storm Café & Kitchen','Coffee & juice bar','Replenish straws',149),
('Storm Café & Kitchen','Coffee & juice bar','Replenish utensils',150),
('Storm Café & Kitchen','Coffee & juice bar','Replenish napkins',151),
('Storm Café & Kitchen','Drink fridge','Clean drink fridge',152),
('Storm Café & Kitchen','Drink fridge','Restock drink fridge',153),
('Storm Café & Kitchen','Drink fridge','Organize drink fridge',154),
('Storm Café & Kitchen','Seating area','Clean tables',155),
('Storm Café & Kitchen','Seating area','Clean chairs',156),
('Storm Café & Kitchen','Seating area','Clean café floors',157),
('Storm Café & Kitchen','Seating area','Empty café garbage',158),
('Laundry & Towels','Laundry & towels','Collect used towels',159),
('Laundry & Towels','Laundry & towels','Check washer status',160),
('Laundry & Towels','Laundry & towels','Check dryer status',161),
('Laundry & Towels','Laundry & towels','Transfer laundry',162),
('Laundry & Towels','Laundry & towels','Fold clean towels',163),
('Laundry & Towels','Laundry & towels','Replenish towels',164);
