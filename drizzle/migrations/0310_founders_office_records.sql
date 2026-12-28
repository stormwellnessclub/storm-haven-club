-- The Founder's Office reads the club's own records here: the owner's real commitments, the figures, what an agent may look up, and the checks that find work.
-- Nothing in this file writes to a booking, a member, a payment, a shift or payroll.

/* ------------------------------------------------------------ the owner's own schedule, by linked login and stable record ids */
CREATE FUNCTION public._founder_teacher() RETURNS uuid[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(array_agg(DISTINCT x), '{}') FROM (
    SELECT i.id AS x FROM public.instructors i JOIN public.founder_access a ON a.user_id = i.user_id AND a.side = 'owner'
    UNION SELECT s.instructor_id FROM public.founder_settings s WHERE s.instructor_id IS NOT NULL) q
$$;
CREATE FUNCTION public.founder_teacher_options() RETURNS TABLE (id uuid, name text, linked boolean) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.founder_side() IS DISTINCT FROM 'owner' THEN RAISE EXCEPTION 'Owner access required'; END IF;
  RETURN QUERY SELECT i.id, btrim(concat_ws(' ', i.first_name, i.last_name)), i.id = ANY (public._founder_teacher()) FROM public.instructors i WHERE i.is_active ORDER BY 3 DESC, 2;
END $$;

CREATE FUNCTION public.founder_my_schedule(p_from date, p_to date)
RETURNS TABLE (id text, source text, title text, who text, day date, start_min integer, end_min integer, booked integer, spots integer, place text, finished boolean, link text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE me uuid := auth.uid(); mine uuid[];
BEGIN
  IF public.founder_side() IS DISTINCT FROM 'owner' THEN RAISE EXCEPTION 'Owner access required'; END IF;
  IF p_to < p_from OR p_to - p_from > 120 THEN RAISE EXCEPTION 'Choose a shorter stretch of days'; END IF;
  mine := public._founder_teacher();
  RETURN QUERY
  -- A substitution changes the class's own teacher, so a class someone else covers leaves this list by itself.
  SELECT 'class:' || c.id, 'teaching', t.name::text, NULL::text, c.session_date,
      (extract(hour FROM c.start_time) * 60 + extract(minute FROM c.start_time))::int, (extract(hour FROM c.end_time) * 60 + extract(minute FROM c.end_time))::int,
      c.current_enrollment, c.max_capacity, c.room::text, false, '/admin/class-roster/' || c.id
    FROM public.class_sessions c JOIN public.class_types t ON t.id = c.class_type_id
    WHERE c.instructor_id = ANY (mine) AND NOT c.is_cancelled AND c.session_date BETWEEN p_from AND p_to
  UNION ALL
  SELECT 'pt:' || a.id, 'client', CASE a.format::text WHEN 'semi_private' THEN 'Semi-private training' ELSE 'One-to-one training' END,
      nullif(btrim(concat_ws(' ', p.first_name, p.last_name)), ''), (a.starts_at AT TIME ZONE 'America/Detroit')::date,
      (extract(hour FROM a.starts_at AT TIME ZONE 'America/Detroit') * 60 + extract(minute FROM a.starts_at AT TIME ZONE 'America/Detroit'))::int,
      (extract(hour FROM a.starts_at AT TIME ZONE 'America/Detroit') * 60 + extract(minute FROM a.starts_at AT TIME ZONE 'America/Detroit'))::int + a.duration_minutes,
      NULL::int, NULL::int, NULL::text, a.status::text = 'completed', '/admin/pt/schedule'
    FROM public.pt_appointments a LEFT JOIN public.profiles p ON p.user_id = a.user_id
    WHERE a.instructor_id = ANY (mine) AND a.status::text IN ('scheduled','completed') AND NOT a.is_waitlist
      AND (a.starts_at AT TIME ZONE 'America/Detroit')::date BETWEEN p_from AND p_to
  UNION ALL
  SELECT 'booking:' || c.id, 'attending', t.name::text, NULL::text, c.session_date,
      (extract(hour FROM c.start_time) * 60 + extract(minute FROM c.start_time))::int, (extract(hour FROM c.end_time) * 60 + extract(minute FROM c.end_time))::int,
      NULL::int, NULL::int, c.room::text, false, '/admin/class-roster/' || c.id
    FROM public.class_sessions c JOIN public.class_types t ON t.id = c.class_type_id
    WHERE NOT c.is_cancelled AND c.session_date BETWEEN p_from AND p_to AND NOT coalesce(c.instructor_id = ANY (mine), false)
      AND EXISTS (SELECT 1 FROM public.class_bookings b WHERE b.session_id = c.id AND b.user_id = me AND b.status::text IN ('confirmed','completed'))
  UNION ALL
  SELECT 'mypt:' || a.id, 'attending', 'Training for you', NULL::text, (a.starts_at AT TIME ZONE 'America/Detroit')::date,
      (extract(hour FROM a.starts_at AT TIME ZONE 'America/Detroit') * 60 + extract(minute FROM a.starts_at AT TIME ZONE 'America/Detroit'))::int,
      (extract(hour FROM a.starts_at AT TIME ZONE 'America/Detroit') * 60 + extract(minute FROM a.starts_at AT TIME ZONE 'America/Detroit'))::int + a.duration_minutes,
      NULL::int, NULL::int, NULL::text, a.status::text = 'completed', NULL::text
    FROM public.pt_appointments a
    WHERE a.user_id = me AND NOT coalesce(a.instructor_id = ANY (mine), false) AND a.status::text IN ('scheduled','completed') AND NOT a.is_waitlist
      AND (a.starts_at AT TIME ZONE 'America/Detroit')::date BETWEEN p_from AND p_to
  UNION ALL
  SELECT 'spa:' || s.id, 'attending', s.service_name::text, NULL::text, s.appointment_date,
      (extract(hour FROM s.appointment_time) * 60 + extract(minute FROM s.appointment_time))::int, (extract(hour FROM s.appointment_time) * 60 + extract(minute FROM s.appointment_time))::int + s.duration_minutes,
      NULL::int, NULL::int, 'Spa Aella', s.completed_at IS NOT NULL, NULL::text
    FROM public.spa_appointments s WHERE s.user_id = me AND s.status !~* 'cancel|no.?show|declin' AND s.appointment_date BETWEEN p_from AND p_to
  UNION ALL
  SELECT 'shift:' || h.id, 'shift', coalesce(nullif(h.position, ''), nullif(h.department, ''), 'Shift')::text, NULL::text, h.shift_date,
      (extract(hour FROM h.start_time) * 60 + extract(minute FROM h.start_time))::int, (extract(hour FROM h.end_time) * 60 + extract(minute FROM h.end_time))::int,
      NULL::int, NULL::int, NULL::text, false, '/admin/staff-schedule'
    FROM public.staff_shifts h WHERE h.user_id = me AND h.status::text = 'scheduled' AND h.shift_date BETWEEN p_from AND p_to
  ORDER BY 5, 6;
END $$;

-- The assistant sees when the owner is taken, never by what. It now counts classes and clients too.
CREATE OR REPLACE FUNCTION public.founder_owner_busy(p_from date, p_to date) RETURNS TABLE (item_date date, start_time time, minutes integer) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE mine uuid[] := public._founder_teacher();
BEGIN
  IF public.founder_side() IS NULL THEN RAISE EXCEPTION 'Dashboard access required'; END IF;
  RETURN QUERY SELECT * FROM (
    SELECT i.item_date, i.start_time, coalesce(i.minutes, 30) FROM public.founder_private_items i
      WHERE i.removed_at IS NULL AND i.done_at IS NULL AND i.start_time IS NOT NULL AND i.item_date BETWEEN p_from AND p_to
    UNION ALL SELECT c.session_date, c.start_time, (extract(epoch FROM c.end_time - c.start_time) / 60)::int FROM public.class_sessions c
      WHERE c.instructor_id = ANY (mine) AND NOT c.is_cancelled AND c.session_date BETWEEN p_from AND p_to
    UNION ALL SELECT (a.starts_at AT TIME ZONE 'America/Detroit')::date, (a.starts_at AT TIME ZONE 'America/Detroit')::time, a.duration_minutes FROM public.pt_appointments a
      WHERE a.instructor_id = ANY (mine) AND a.status::text = 'scheduled' AND NOT a.is_waitlist AND (a.starts_at AT TIME ZONE 'America/Detroit')::date BETWEEN p_from AND p_to
  ) q ORDER BY 1, 2;
END $$;

/* ------------------------------------------------------------ the club's figures, a day at a time */
CREATE FUNCTION public._founder_days(p_from date, p_to date) RETURNS TABLE (day date, booked bigint, places bigint, spa bigint, cafe bigint, money_cents bigint, training bigint, visits bigint) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT d::date,
    (SELECT coalesce(sum(c.current_enrollment), 0) FROM public.class_sessions c WHERE c.session_date = d::date AND NOT c.is_cancelled AND NOT c.is_hidden),
    (SELECT coalesce(sum(c.max_capacity), 0) FROM public.class_sessions c WHERE c.session_date = d::date AND NOT c.is_cancelled AND NOT c.is_hidden),
    (SELECT count(*) FROM public.spa_appointments s WHERE s.appointment_date = d::date AND s.status !~* 'cancel|no.?show|declin'),
    (SELECT count(*) FROM public.cafe_orders o WHERE (o.created_at AT TIME ZONE 'America/Detroit')::date = d::date AND o.created_at >= p_from - 1 AND o.status IN ('completed','ready','preparing')),
    (SELECT coalesce(sum(r.net_cents), 0) FROM public.revenue_ledger r WHERE r.business_date = d::date AND r.area <> 'gift_cards'),
    (SELECT count(*) FROM public.pt_appointments a WHERE (a.starts_at AT TIME ZONE 'America/Detroit')::date = d::date AND a.starts_at >= p_from - 1 AND NOT a.is_waitlist AND a.status::text IN ('scheduled','completed')),
    (SELECT count(*) FROM public.check_ins k WHERE (k.checked_in_at AT TIME ZONE 'America/Detroit')::date = d::date AND k.checked_in_at >= p_from - 1)
  FROM generate_series(p_from, p_to, interval '1 day') d
$$;
CREATE FUNCTION public.founder_figures(p_days integer DEFAULT 28) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE t date := (now() AT TIME ZONE 'America/Detroit')::date;
BEGIN
  IF public.founder_side() IS DISTINCT FROM 'owner' THEN RAISE EXCEPTION 'Owner access required'; END IF;
  IF p_days NOT BETWEEN 7 AND 60 THEN RAISE EXCEPTION 'Choose 7 to 60 days'; END IF;
  RETURN jsonb_build_object('through', t - 1, 'read_at', now(),
    'money_read_at', (SELECT max(last_success_at) FROM public.revenue_ledger_sync_state),
    'days', (SELECT jsonb_agg(to_jsonb(x) ORDER BY x.day) FROM public._founder_days(t - p_days, t - 1) x));
END $$;

/* ------------------------------------------------------------ what an agent may look up: counts and class names, never a person, a contact detail or a pay amount */
CREATE FUNCTION public.founder_look(p_agent text, p_source text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_side text := public.founder_side(); t date := (now() AT TIME ZONE 'America/Detroit')::date; v jsonb;
BEGIN
  IF v_side IS NULL THEN RAISE EXCEPTION 'Dashboard access required'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.founder_agents WHERE key = p_agent AND active AND p_source = ANY (sources) AND (v_side = 'owner' OR NOT owner_only)) THEN RAISE EXCEPTION 'That agent can''t open that record'; END IF;
  IF v_side <> 'owner' AND p_source NOT IN ('events','classes','quiet_classes') THEN RAISE EXCEPTION 'That record is for the owner only'; END IF;
  IF p_source = 'classes' THEN
    SELECT jsonb_agg(jsonb_build_object('day', c.session_date, 'start', to_char(c.start_time, 'HH24:MI'), 'class', y.name, 'booked', c.current_enrollment, 'places', c.max_capacity) ORDER BY c.session_date, c.start_time) INTO v
      FROM public.class_sessions c JOIN public.class_types y ON y.id = c.class_type_id WHERE c.session_date BETWEEN t AND t + 7 AND NOT c.is_cancelled AND NOT c.is_hidden;
  ELSIF p_source = 'quiet_classes' THEN
    SELECT jsonb_agg(to_jsonb(q) ORDER BY q.percent_full) INTO v FROM (
      SELECT to_char(min(c.session_date), 'FMDay') AS weekday, to_char(min(c.start_time), 'HH24:MI') AS start, min(y.name) AS class, count(*) AS weeks, round(100.0 * sum(c.current_enrollment) / nullif(sum(c.max_capacity), 0)) AS percent_full
      FROM public.class_sessions c JOIN public.class_types y ON y.id = c.class_type_id
      WHERE c.schedule_id IS NOT NULL AND c.session_date BETWEEN t - 28 AND t - 1 AND NOT c.is_cancelled AND NOT c.is_hidden GROUP BY c.schedule_id HAVING count(*) >= 3 ORDER BY 5 LIMIT 15) q;
  ELSIF p_source = 'waitlists' THEN
    SELECT jsonb_agg(jsonb_build_object('day', c.session_date, 'start', to_char(c.start_time, 'HH24:MI'), 'class', y.name, 'waiting', w.n, 'booked', c.current_enrollment, 'places', c.max_capacity) ORDER BY c.session_date) INTO v
      FROM (SELECT session_id, count(DISTINCT user_id) AS n FROM public.class_waitlist WHERE status::text IN ('waiting','notified') GROUP BY 1) w
      JOIN public.class_sessions c ON c.id = w.session_id JOIN public.class_types y ON y.id = c.class_type_id WHERE c.session_date BETWEEN t AND t + 21 AND NOT c.is_cancelled;
  ELSIF p_source = 'spa' THEN
    SELECT jsonb_agg(to_jsonb(q) ORDER BY q.day) INTO v FROM (
      SELECT s.appointment_date AS day, s.service_category AS kind, count(*) AS visits, sum(s.duration_minutes) AS minutes FROM public.spa_appointments s
      WHERE s.appointment_date BETWEEN t - 14 AND t + 14 AND s.status !~* 'cancel|no.?show|declin' GROUP BY 1, 2) q;
  ELSIF p_source = 'shifts' THEN
    SELECT jsonb_agg(to_jsonb(q) ORDER BY q.day) INTO v FROM (
      SELECT h.shift_date AS day, coalesce(h.department, 'other') AS department, count(*) FILTER (WHERE h.user_id IS NOT NULL OR h.person_name IS NOT NULL) AS filled, count(*) FILTER (WHERE h.user_id IS NULL AND h.person_name IS NULL) AS open
      FROM public.staff_shifts h WHERE h.shift_date BETWEEN t AND t + 7 AND h.status::text = 'scheduled' GROUP BY 1, 2) q;
  ELSIF p_source = 'money' THEN
    SELECT jsonb_agg(to_jsonb(q) ORDER BY q.week, q.area) INTO v FROM (
      SELECT date_trunc('week', r.business_date)::date AS week, r.area, round(sum(r.net_cents) / 100.0) AS dollars FROM public.revenue_ledger r WHERE r.business_date BETWEEN t - 42 AND t - 1 GROUP BY 1, 2) q;
  ELSIF p_source = 'cafe' THEN
    SELECT jsonb_agg(jsonb_build_object('day', x.day, 'orders', x.cafe) ORDER BY x.day) INTO v FROM public._founder_days(t - 21, t - 1) x;
  ELSIF p_source = 'events' THEN
    SELECT jsonb_agg(jsonb_build_object('event', e.title, 'day', (e.starts_at AT TIME ZONE 'America/Detroit')::date, 'places', e.capacity, 'members_only', e.members_only, 'status', e.status) ORDER BY e.starts_at) INTO v
      FROM public.events e WHERE e.starts_at BETWEEN now() AND now() + interval '60 days' AND e.status !~* 'draft|cancel|archiv';
  ELSIF p_source = 'schedule' THEN
    SELECT jsonb_agg(jsonb_build_object('day', s.day, 'from', s.start_min, 'to', s.end_min, 'kind', s.source) ORDER BY s.day, s.start_min) INTO v FROM public.founder_my_schedule(t, t + 7) s;
  ELSIF p_source = 'cases' THEN
    SELECT jsonb_agg(jsonb_build_object('title', c.title, 'state', c.state, 'summary', c.summary) ORDER BY c.rank DESC) INTO v FROM (SELECT * FROM public.founder_cases WHERE state IN ('ready','following','later') ORDER BY rank DESC LIMIT 15) c;
  ELSE RAISE EXCEPTION 'That record isn''t connected yet'; END IF;
  RETURN jsonb_build_object('source', p_source, 'read_at', now(), 'rows', coalesce(v, '[]'::jsonb));
END $$;

/* ------------------------------------------------------------ the checks. Plain sums over records: no AI and no cost. */
-- Same facts keep the same case and version. New facts make a new version, so an old yes can't approve them.
CREATE FUNCTION public._founder_case(p_key text, p_finder text, p_agent text, p_rank integer, p_title text, p_summary text, p_evidence jsonb, p_unknowns text[], p_options jsonb, p_proposal text, p_on_yes jsonb, p_silent text, p_measure jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o public.founder_cases; t date := (now() AT TIME ZONE 'America/Detroit')::date;
BEGIN
  SELECT * INTO o FROM public.founder_cases WHERE key = p_key FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.founder_cases (key, finder, agent, rank, title, summary, evidence, unknowns, options, proposal, on_yes, if_silent, measure)
      VALUES (p_key, p_finder, p_agent, p_rank, p_title, p_summary, p_evidence, p_unknowns, p_options, p_proposal, p_on_yes, p_silent, p_measure) RETURNING * INTO o;
    INSERT INTO public.founder_log (about, about_id, what) VALUES ('case', o.id::text, 'found');
    RETURN;
  END IF;
  IF o.state = 'later' AND o.later_until > t THEN UPDATE public.founder_cases SET checked_at = now() WHERE id = o.id; RETURN; END IF;
  -- An answered case stays answered. It isn't asked again.
  IF o.state NOT IN ('ready','later','gone') THEN UPDATE public.founder_cases SET checked_at = now(), measure = coalesce(o.measure, '{}'::jsonb) || jsonb_build_object('now', p_measure->'start') WHERE id = o.id; RETURN; END IF;
  UPDATE public.founder_cases SET checked_at = now(), rank = p_rank, state = 'ready', later_until = NULL,
    version = o.version + CASE WHEN (o.title, o.summary, o.evidence, o.options, o.proposal, o.on_yes) IS DISTINCT FROM (p_title, p_summary, p_evidence, p_options, p_proposal, p_on_yes) THEN 1 ELSE 0 END,
    title = p_title, summary = p_summary, evidence = p_evidence, unknowns = p_unknowns, options = p_options, proposal = p_proposal, on_yes = p_on_yes, if_silent = p_silent, measure = p_measure,
    updated_at = CASE WHEN (o.title, o.summary, o.evidence, o.proposal) IS DISTINCT FROM (p_title, p_summary, p_evidence, p_proposal) THEN now() ELSE o.updated_at END
    WHERE id = o.id;
END $$;

CREATE FUNCTION public.founder_run_checks() RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t date := (now() AT TIME ZONE 'America/Detroit')::date; began timestamptz := now(); r record; v_clash boolean; v_same boolean; v_cancels int; v_near jsonb; at_after time; v_n int; v_new int;
  hm CONSTANT text := 'FMHH12:MI AM';
BEGIN
  IF public.founder_side() IS DISTINCT FROM 'owner' THEN RAISE EXCEPTION 'Owner access required'; END IF;
  IF (SELECT paused FROM public.founder_settings) THEN RETURN jsonb_build_object('paused', true); END IF;
  PERFORM pg_advisory_xact_lock(hashtext('founder_run_checks'));
  SELECT count(*) INTO v_new FROM public.founder_cases;

  -- 1. A full class with people waiting.
  FOR r IN SELECT c.*, y.name AS class, w.n AS waiting, i.first_name AS teacher FROM public.class_sessions c
      JOIN public.class_types y ON y.id = c.class_type_id LEFT JOIN public.instructors i ON i.id = c.instructor_id
      JOIN (SELECT session_id, count(DISTINCT user_id) AS n FROM public.class_waitlist WHERE status::text IN ('waiting','notified') GROUP BY 1) w ON w.session_id = c.id
      WHERE c.session_date BETWEEN t + 1 AND t + 14 AND NOT c.is_cancelled AND NOT c.is_hidden AND c.current_enrollment >= c.max_capacity AND w.n >= 3 LOOP
    at_after := r.end_time + interval '15 minutes';
    v_clash := EXISTS (SELECT 1 FROM public.class_sessions x WHERE x.session_date = r.session_date AND NOT x.is_cancelled AND x.id <> r.id AND x.room IS NOT DISTINCT FROM r.room AND x.start_time < at_after + (r.end_time - r.start_time) AND x.end_time > r.end_time);
    v_same := r.instructor_id IS NULL OR EXISTS (SELECT 1 FROM public.class_sessions x WHERE x.session_date = r.session_date AND NOT x.is_cancelled AND x.id <> r.id AND x.instructor_id = r.instructor_id AND x.start_time < at_after + (r.end_time - r.start_time) AND x.end_time > r.end_time);
    SELECT count(*) INTO v_cancels FROM public.class_bookings b JOIN public.class_sessions x ON x.id = b.session_id WHERE x.schedule_id = r.schedule_id AND r.schedule_id IS NOT NULL AND x.session_date BETWEEN t - 28 AND t - 1 AND b.status::text = 'cancelled';
    SELECT coalesce(jsonb_agg(z.line ORDER BY z.o), '[]') INTO v_near FROM (SELECT to_char(x.session_date, 'FMDay') || ' ' || to_char(x.start_time, hm) || ', ' || (x.max_capacity - x.current_enrollment) || ' open' AS line, x.session_date + x.start_time AS o
      FROM public.class_sessions x WHERE x.class_type_id = r.class_type_id AND x.id <> r.id AND NOT x.is_cancelled AND NOT x.is_hidden AND x.session_date BETWEEN r.session_date - 2 AND r.session_date + 2 AND x.session_date > t AND x.current_enrollment < x.max_capacity ORDER BY 2 LIMIT 4) z;
    PERFORM public._founder_case('class-full:' || r.id, 'class-full', 'programming', least(95, 70 + r.waiting::int),
      r.class || ' on ' || to_char(r.session_date, 'FMDay') || ' is full with ' || r.waiting || ' waiting',
      CASE WHEN jsonb_array_length(v_near) > 0 THEN 'The same class has open places nearby. Offer those first, before adding another.'
           WHEN v_clash THEN 'The room is taken right after, so a second class needs another time.'
           ELSE 'The room looks free at ' || to_char(at_after, hm) || '. Coverage is the open question.' END,
      jsonb_build_array(
        jsonb_build_object('what', 'Booked', 'found', r.current_enrollment || ' of ' || r.max_capacity, 'from', 'Class schedule'),
        jsonb_build_object('what', 'Waiting', 'found', r.waiting || ' people, each counted once', 'from', 'Waitlist'),
        jsonb_build_object('what', 'Cancellations in the last four weeks of this class', 'found', v_cancels::text, 'from', 'Bookings'),
        jsonb_build_object('what', 'Room right after', 'found', CASE WHEN v_clash THEN 'In use' ELSE 'No class booked' END, 'from', 'Class schedule'),
        jsonb_build_object('what', coalesce(r.teacher, 'The teacher') || ' right after', 'found', CASE WHEN r.instructor_id IS NULL THEN 'No teacher set' WHEN v_same THEN 'Teaching another class' ELSE 'No other class then' END, 'from', 'Class schedule'),
        jsonb_build_object('what', 'Same class nearby with room', 'found', CASE WHEN jsonb_array_length(v_near) = 0 THEN 'None' ELSE (SELECT string_agg(value, '; ') FROM jsonb_array_elements_text(v_near)) END, 'from', 'Class schedule')),
      ARRAY['Whether anyone is free to teach. The site does not record it.', 'Which other times the people waiting could make.'],
      (CASE WHEN jsonb_array_length(v_near) > 0 THEN jsonb_build_array(jsonb_build_object('key', 'offer', 'name', 'Offer the open places nearby', 'words', 'Please contact the people waiting for ' || r.class || ' on ' || to_char(r.session_date, 'FMDay, FMMonth FMDD') || ' and offer them the places still open: ' || (SELECT string_agg(value, '; ') FROM jsonb_array_elements_text(v_near)) || '. Tell me how many say yes before we think about a second class.')) ELSE '[]'::jsonb END)
      || jsonb_build_array(jsonb_build_object('key', 'second', 'name', CASE WHEN v_clash THEN 'Find a time for a second class' ELSE 'A second class at ' || to_char(at_after, hm) END,
        'words', CASE WHEN v_clash THEN 'Please find a time on ' || to_char(r.session_date, 'FMDay, FMMonth FMDD') || ' when a teacher and a room are both free for a second ' || r.class || '. Hold off on posting it or contacting anyone waiting.'
          ELSE 'Please confirm who can teach a second ' || r.class || ' on ' || to_char(r.session_date, 'FMDay, FMMonth FMDD') || ' at ' || to_char(at_after, hm) || ', and that the room can be ready in time. Hold off on posting it or contacting anyone waiting.' END)),
      CASE WHEN jsonb_array_length(v_near) > 0 THEN 'Please contact the people waiting for ' || r.class || ' on ' || to_char(r.session_date, 'FMDay, FMMonth FMDD') || ' and offer them the places still open: ' || (SELECT string_agg(value, '; ') FROM jsonb_array_elements_text(v_near)) || '. Tell me how many say yes before we think about a second class.'
        WHEN v_clash THEN 'Please find a time on ' || to_char(r.session_date, 'FMDay, FMMonth FMDD') || ' when a teacher and a room are both free for a second ' || r.class || '. Hold off on posting it or contacting anyone waiting.'
        ELSE 'Please confirm who can teach a second ' || r.class || ' on ' || to_char(r.session_date, 'FMDay, FMMonth FMDD') || ' at ' || to_char(at_after, hm) || ', and that the room can be ready in time. Hold off on posting it or contacting anyone waiting.' END,
      jsonb_build_object('do', 'handoff', 'title', r.class || ' waitlist, ' || to_char(r.session_date, 'FMDay'), 'by', greatest(t, least(t + 1, r.session_date - 1)), 'link', '/admin/class-roster/' || r.id),
      'The waitlist keeps moving on its own as people cancel.', jsonb_build_object('what', 'waiting', 'id', r.id, 'start', r.waiting));
  END LOOP;

  -- 2. A weekly class that has stayed under 40% full for four weeks.
  FOR r IN SELECT c.schedule_id, min(y.name) AS class, min(c.session_date) AS d, min(c.start_time) AS s, count(*) AS weeks, sum(c.current_enrollment) AS b, sum(c.max_capacity) AS m, string_agg(c.current_enrollment || ' of ' || c.max_capacity, ', ' ORDER BY c.session_date) AS each
      FROM public.class_sessions c JOIN public.class_types y ON y.id = c.class_type_id JOIN public.class_schedules h ON h.id = c.schedule_id AND h.is_active AND (h.effective_until IS NULL OR h.effective_until > t + 7)
      WHERE c.session_date BETWEEN t - 28 AND t - 1 AND NOT c.is_cancelled AND NOT c.is_hidden AND NOT c.is_invite_only GROUP BY c.schedule_id
      HAVING count(*) >= 4 AND sum(c.max_capacity) > 0 AND sum(c.current_enrollment) < 0.4 * sum(c.max_capacity) ORDER BY sum(c.current_enrollment)::numeric / sum(c.max_capacity) LIMIT 4 LOOP
    PERFORM public._founder_case('class-quiet:' || r.schedule_id || ':' || to_char(t, 'YYYY-MM'), 'class-quiet', 'programming', 52,
      to_char(r.d, 'FMDay') || ' ' || to_char(r.s, hm) || ' ' || r.class || ' has been quiet for a month', 'About ' || round(r.b::numeric / r.weeks, 1) || ' people a class, or ' || round(100.0 * r.b / r.m) || '% full. That is a pattern, not one slow week.',
      jsonb_build_array(jsonb_build_object('what', 'Last ' || r.weeks || ' classes', 'found', r.each, 'from', 'Class schedule')),
      ARRAY['Why people are not choosing it.', 'Whether a new time would suit them better.'],
      jsonb_build_array(jsonb_build_object('key', 'ask', 'name', 'Ask the people who come', 'words', 'Please ask the people who come to ' || r.class || ' on ' || to_char(r.d, 'FMDay') || ' what they like about it, and whether an earlier or later start would suit them. Tell me what you hear by the end of next week.'),
        jsonb_build_object('key', 'watch', 'name', 'Feature it for two weeks', 'words', 'Please have the front desk mention ' || r.class || ' on ' || to_char(r.d, 'FMDay') || ' at ' || to_char(r.s, hm) || ' to anyone booking a similar class for the next two weeks. Then tell me the numbers.')),
      'Please ask the people who come to ' || r.class || ' on ' || to_char(r.d, 'FMDay') || ' what they like about it, and whether an earlier or later start would suit them. Tell me what you hear by the end of next week.',
      jsonb_build_object('do', 'handoff', 'title', 'Learn why ' || r.class || ' is quiet', 'by', t + 10, 'link', '/admin/class-schedules'), 'The class stays as it is.', jsonb_build_object('what', 'fill', 'id', r.schedule_id, 'start', round(100.0 * r.b / r.m)));
  END LOOP;

  -- 3. A shift nobody clocked out of. Hours are never guessed.
  FOR r IN SELECT k.*, nullif(btrim(concat_ws(' ', p.first_name, p.last_name)), '') AS person FROM public.staff_shift_clocks k LEFT JOIN public.profiles p ON p.user_id = k.staff_user_id
      WHERE k.clock_in_at > now() - interval '16 days' AND NOT k.admin_adjusted AND (k.auto_closed OR (k.clock_out_at IS NULL AND k.clock_in_at < now() - interval '14 hours')) LOOP
    PERFORM public._founder_case('clock:' || r.id, 'clock', 'finance', 76, 'A time entry needs checking', coalesce(r.person, 'Someone') || ' has no confirmed clock-out for ' || to_char(r.clock_in_at AT TIME ZONE 'America/Detroit', 'FMDay, FMMonth FMDD') || '.',
      jsonb_build_array(jsonb_build_object('what', 'Clocked in', 'found', to_char(r.clock_in_at AT TIME ZONE 'America/Detroit', 'FMDay ' || hm), 'from', 'Time clock'),
        jsonb_build_object('what', 'Clocked out', 'found', CASE WHEN r.auto_closed THEN 'Closed by the system, not by the person' ELSE 'Missing' END, 'from', 'Time clock')),
      ARRAY['When they really left.'], '[]'::jsonb,
      'Please ask ' || coalesce(r.person, 'the person on this shift') || ' what time they left on ' || to_char(r.clock_in_at AT TIME ZONE 'America/Detroit', 'FMDay, FMMonth FMDD') || ', and whether they took a break. Send me their answer in their own words.',
      jsonb_build_object('do', 'handoff', 'title', 'Confirm a clock-out time', 'by', t + 1, 'link', '/admin/payroll'), 'The entry stays unresolved. Hours are never filled in for anyone.', jsonb_build_object('what', 'clock', 'id', r.id, 'start', 1));
  END LOOP;

  -- 4. A published shift with nobody on it this week.
  FOR r IN SELECT h.shift_date AS d, coalesce(nullif(h.department, ''), 'the club') AS dep, count(*) AS n, string_agg(to_char(h.start_time, hm) || ' to ' || to_char(h.end_time, hm), ', ' ORDER BY h.start_time) AS times FROM public.staff_shifts h
      WHERE h.shift_date BETWEEN t AND t + 7 AND h.status::text = 'scheduled' AND h.published_at IS NOT NULL AND h.user_id IS NULL AND h.person_name IS NULL AND h.person_ref IS NULL GROUP BY 1, 2 LOOP
    PERFORM public._founder_case('shift-open:' || r.d || ':' || r.dep, 'shift-open', 'operations', CASE WHEN r.d <= t + 1 THEN 92 ELSE 80 END, 'Nobody is on ' || replace(r.dep, '_', ' ') || ' for part of ' || to_char(r.d, 'FMDay'), r.times || ' has no one assigned.',
      jsonb_build_array(jsonb_build_object('what', 'Open shifts', 'found', r.times, 'from', 'Staff schedule')), ARRAY['Who can take it.'], '[]'::jsonb,
      'Please find someone for ' || replace(r.dep, '_', ' ') || ' on ' || to_char(r.d, 'FMDay, FMMonth FMDD') || ', ' || r.times || '. Tell me who said yes before you change the schedule.',
      jsonb_build_object('do', 'handoff', 'title', 'Cover ' || replace(r.dep, '_', ' ') || ' on ' || to_char(r.d, 'FMDay'), 'by', greatest(t, r.d - 1), 'link', '/admin/staff-schedule'), 'The shift stays open.', jsonb_build_object('what', 'shift', 'id', r.d, 'start', r.n));
  END LOOP;

  -- 5. Café orders well under their own usual. Needs four full weeks to compare with.
  SELECT sum(cafe) FILTER (WHERE day >= t - 7) AS wk, sum(cafe) FILTER (WHERE day < t - 7) / 4.0 AS usual, count(*) FILTER (WHERE cafe > 0 AND day < t - 7) AS had INTO r FROM public._founder_days(t - 35, t - 1);
  IF r.had >= 20 AND r.usual >= 20 AND r.wk < 0.75 * r.usual THEN
    PERFORM public._founder_case('cafe-dip:' || to_char(t, 'IYYY-IW'), 'cafe-dip', 'operations', 60, 'The café had a slower week than usual', r.wk || ' orders in seven days. A usual week is about ' || round(r.usual) || '.',
      jsonb_build_array(jsonb_build_object('what', 'Last seven days', 'found', r.wk::text || ' orders', 'from', 'Café orders'), jsonb_build_object('what', 'Average of the four weeks before', 'found', round(r.usual)::text || ' orders', 'from', 'Café orders')),
      ARRAY['Whether hours, stock or a holiday explain it.'], '[]'::jsonb, 'Please ask the café team what was different this past week: hours, anything out of stock, or a holiday. Two or three lines is plenty.',
      jsonb_build_object('do', 'handoff', 'title', 'Find out why the café was quiet', 'by', t + 2, 'link', '/admin/cafe'), 'I will compare again next week.', jsonb_build_object('what', 'cafe', 'start', r.wk));
  END IF;

  -- 6. Something the assistant has had for three days past its date.
  FOR r IN SELECT x.* FROM public.founder_shared_items x WHERE x.kind = 'task' AND x.assigned = 'assistant' AND x.done_at IS NULL AND x.removed_at IS NULL AND x.revoked_at IS NULL AND x.stage <> 'review' AND x.item_date < t - 2 LOOP
    PERFORM public._founder_case('handoff-late:' || r.id, 'handoff-late', 'chief', 64, '“' || left(r.title, 90) || '” has stalled', 'It was due ' || to_char(r.item_date, 'FMDay, FMMonth FMDD') || CASE r.stage WHEN 'blocked' THEN ' and is marked stuck.' WHEN 'shared' THEN ' and has not been accepted yet.' ELSE ' and is still open.' END,
      jsonb_build_array(jsonb_build_object('what', 'Where it stands', 'found', r.stage, 'from', 'Shared work')), '{}', '[]'::jsonb, 'Checking on “' || left(r.title, 200) || '”. What is holding it up, and what would help you finish it?',
      jsonb_build_object('do', 'message', 'item', r.id), 'It stays on their list.', jsonb_build_object('what', 'handoff', 'id', r.id, 'start', 1));
  END LOOP;

  -- What is no longer true closes by itself.
  WITH shut AS (UPDATE public.founder_cases SET state = 'gone', result = 'This settled without you.', updated_at = now() WHERE state IN ('ready','later') AND checked_at < began AND finder IN ('class-full','class-quiet','clock','shift-open','cafe-dip','handoff-late') RETURNING id)
    INSERT INTO public.founder_log (about, about_id, what) SELECT 'case', id::text, 'settled by itself' FROM shut;

  -- After a yes: the work comes back done, then the result is read from the same record that raised it.
  UPDATE public.founder_cases c SET state = 'verified', updated_at = now(), result = CASE
      WHEN c.checked_at >= began THEN 'The work was finished. It still shows in the records: ' || coalesce(c.measure->>'now', '') || ' now, ' || coalesce(c.measure->>'start', '') || ' when found.'
      ELSE 'The work was finished, and the problem no longer shows in the records.' END
    WHERE c.state IN ('approved','following') AND EXISTS (SELECT 1 FROM public.founder_shared_items s WHERE s.case_id = c.id AND s.done_at IS NOT NULL);
  SELECT count(*) INTO v_n FROM public.founder_cases;
  INSERT INTO public.founder_log (side, about, about_id, what, detail) VALUES ('owner', 'checks', t::text, 'ran', jsonb_build_object('found', v_n - v_new));
  RETURN jsonb_build_object('at', now(), 'found', v_n - v_new, 'open', (SELECT count(*) FROM public.founder_cases WHERE state = 'ready'));
END $$;

-- One answer for the exact version that was read. A yes does its one piece of work in the same step, so it can't happen twice.
CREATE FUNCTION public.founder_answer(p_case uuid, p_version integer, p_decision text, p_words text, p_reason text DEFAULT NULL, p_until date DEFAULT NULL) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.founder_cases; v_item uuid; v_approval uuid; t date := (now() AT TIME ZONE 'America/Detroit')::date; w text := btrim(coalesce(p_words, ''));
BEGIN
  IF public.founder_side() IS DISTINCT FROM 'owner' THEN RAISE EXCEPTION 'Owner access required'; END IF;
  SELECT * INTO c FROM public.founder_cases WHERE id = p_case FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'That is no longer here'; END IF;
  IF c.state NOT IN ('ready','later') THEN RAISE EXCEPTION 'You already answered this one'; END IF;
  IF c.version <> p_version THEN RAISE EXCEPTION 'The facts changed while you were reading. Look at the latest version first'; END IF;
  IF p_decision = 'later' THEN
    IF p_until IS NULL OR p_until <= t THEN RAISE EXCEPTION 'Choose a day after today'; END IF;
    UPDATE public.founder_cases SET state = 'later', later_until = p_until, updated_at = now() WHERE id = c.id;
  ELSIF p_decision = 'no' THEN UPDATE public.founder_cases SET state = 'declined', updated_at = now() WHERE id = c.id;
  ELSIF p_decision = 'yes' THEN
    IF length(w) = 0 THEN RAISE EXCEPTION 'There are no words to send'; END IF;
    IF c.on_yes->>'do' = 'handoff' THEN
      INSERT INTO public.founder_shared_items (title, note, item_date, assigned, urgent, case_id, needs_review) VALUES (left(c.on_yes->>'title', 300), w, (c.on_yes->>'by')::date, 'assistant', c.rank >= 90, c.id, true) RETURNING id INTO v_item;
    ELSIF c.on_yes->>'do' = 'message' THEN
      v_item := (c.on_yes->>'item')::uuid;
      INSERT INTO public.founder_shared_messages (item_id, side, words) VALUES (v_item, 'owner', left(w, 4000));
      -- A nudge isn't the work itself, so the case ends here and the item keeps its own place.
    END IF;
    UPDATE public.founder_cases SET state = CASE WHEN c.on_yes->>'do' = 'handoff' THEN 'following' ELSE 'verified' END, result = CASE WHEN c.on_yes->>'do' = 'message' THEN 'You asked about it.' END, updated_at = now() WHERE id = c.id;
  ELSE RAISE EXCEPTION 'Choose yes, no or later'; END IF;
  INSERT INTO public.founder_approvals (case_id, version, decision, words, changed, reason, made_item) VALUES (c.id, c.version, p_decision, w, w <> btrim(c.proposal), nullif(btrim(p_reason), ''), v_item) RETURNING id INTO v_approval;
  INSERT INTO public.founder_log (side, about, about_id, what, detail) VALUES ('owner', 'case', c.id::text, 'answered ' || p_decision, jsonb_build_object('version', c.version));
  RETURN v_item;
END $$;

-- What keeps coming back: the same kind of case answered yes, unchanged, three times in sixty days.
CREATE FUNCTION public.founder_patterns() RETURNS TABLE (finder text, times bigint, unchanged bigint, last_at timestamptz) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.founder_side() IS DISTINCT FROM 'owner' THEN RAISE EXCEPTION 'Owner access required'; END IF;
  RETURN QUERY SELECT c.finder, count(*), count(*) FILTER (WHERE NOT a.changed), max(a.decided_at) FROM public.founder_approvals a JOIN public.founder_cases c ON c.id = a.case_id WHERE a.decision = 'yes' AND a.decided_at > now() - interval '60 days' GROUP BY c.finder HAVING count(*) >= 3 ORDER BY 2 DESC;
END $$;

-- An approved email or text becomes a draft in Campaign Studio, which stays the only place that sends.
CREATE FUNCTION public.campaign_to_studio(p_piece uuid, p_version integer) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.campaign_pieces; l public.campaign_plans; v uuid;
BEGIN
  IF public.founder_side() IS DISTINCT FROM 'owner' THEN RAISE EXCEPTION 'Owner access required'; END IF;
  SELECT * INTO p FROM public.campaign_pieces WHERE id = p_piece AND removed_at IS NULL FOR UPDATE;
  IF NOT FOUND OR p.channel NOT IN ('email','text') THEN RAISE EXCEPTION 'Only emails and texts go to Campaign Studio'; END IF;
  SELECT * INTO l FROM public.campaign_plans WHERE id = p.plan_id;
  IF l.brand <> 'club' THEN RAISE EXCEPTION 'Campaign Studio sends for the club only'; END IF;
  IF p.approved_version IS DISTINCT FROM p.version OR p.version <> p_version THEN RAISE EXCEPTION 'Approve these exact words first'; END IF;
  IF l.paused THEN RAISE EXCEPTION 'This campaign is paused'; END IF;
  IF p.studio_id IS NOT NULL THEN RETURN p.studio_id; END IF;
  INSERT INTO public.marketing_campaigns (name, event_tag, send_email, send_sms, subject, blocks, sms_body, created_by)
    VALUES (left(l.name || ': ' || coalesce(nullif(p.title, ''), p.channel), 160), 'general', p.channel = 'email', p.channel = 'text', CASE WHEN p.channel = 'email' THEN p.title ELSE '' END,
      CASE WHEN p.channel = 'email' THEN jsonb_build_array(jsonb_build_object('type', 'heading', 'text', p.title), jsonb_build_object('type', 'text', 'text', p.words), jsonb_build_object('type', 'signature')) ELSE '[]'::jsonb END,
      CASE WHEN p.channel = 'text' THEN p.words ELSE '' END, auth.uid()) RETURNING id INTO v;
  UPDATE public.campaign_pieces SET studio_id = v WHERE id = p.id;
  INSERT INTO public.founder_log (side, about, about_id, what, detail) VALUES ('owner', 'piece', p.id::text, 'sent to Campaign Studio as a draft', jsonb_build_object('version', p.version));
  RETURN v;
END $$;

DO $$ DECLARE f regprocedure; BEGIN
  FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public'
      AND (p.proname LIKE 'founder\_%' OR p.proname LIKE '\_founder\_%' OR p.proname LIKE 'campaign\_piece\_%' OR p.proname IN ('campaign_can_open','campaign_to_studio')) LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f);
  END LOOP;
END $$;
GRANT EXECUTE ON FUNCTION public.founder_side(), public.founder_status(), public.founder_claim_owner(), public.founder_staff_options(), public.founder_set_assistant(uuid), public.founder_hand_off(uuid,text,text,date,boolean), public.founder_owner_busy(date,date), public.founder_agent_start(text,text),
  public.founder_can_open(uuid), public.founder_file_item(text), public.founder_teacher_options(), public.founder_my_schedule(date,date), public.founder_figures(integer), public.founder_look(text,text), public.founder_run_checks(),
  public.founder_answer(uuid,integer,text,text,text,date), public.founder_patterns(), public.campaign_can_open(uuid), public.campaign_to_studio(uuid,integer) TO authenticated;
