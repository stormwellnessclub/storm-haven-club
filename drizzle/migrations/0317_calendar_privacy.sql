-- Calendar privacy. The owner decides, entry by entry, what the assistant sees. Everything starts completely private.
-- Hidden time is never returned, counted, hinted at or logged where the assistant can read. A time they ask for is simply available to ask for, or not.

/* ------------------------------------------------------------ what the owner chooses */
CREATE TABLE public.founder_calendar_rules (
  life text PRIMARY KEY CHECK (life IN ('office','content','training','protected','personal','teaching','client','shift','attending')),
  level text NOT NULL DEFAULT 'private' CHECK (level IN ('private','busy','limited','shared','collab')),
  hidden boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- Personal time can be opened one entry at a time, never all at once. Club bookings can say what they are, never who with.
  CHECK (CASE WHEN life IN ('personal','protected','attending') THEN level IN ('private','busy') WHEN life IN ('teaching','client','shift') THEN level IN ('private','busy','limited') ELSE true END)
);
INSERT INTO public.founder_calendar_rules (life) VALUES ('office'),('content'),('training'),('protected'),('personal'),('teaching'),('client'),('shift'),('attending');

-- One row for each repeating appointment, so all of its days follow one choice.
CREATE TABLE public.founder_series (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visibility text CHECK (visibility IN ('private','busy','limited','shared','collab')),
  share_show text[] NOT NULL DEFAULT '{}' CHECK (share_show <@ ARRAY['title','kind','note']),
  share_words text CHECK (length(share_words) <= 300),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.founder_private_items
  ADD COLUMN series_id uuid REFERENCES public.founder_series(id) ON DELETE SET NULL,
  -- Empty means it follows its series, then its kind of time.
  ADD COLUMN visibility text CHECK (visibility IN ('private','busy','limited','shared','collab')),
  ADD COLUMN share_show text[] NOT NULL DEFAULT '{}' CHECK (share_show <@ ARRAY['title','kind','note']),
  ADD COLUMN share_words text CHECK (length(share_words) <= 300);
CREATE INDEX founder_private_items_series_idx ON public.founder_private_items (series_id) WHERE series_id IS NOT NULL;

-- Times the owner is happy to be asked for, without showing the calendar.
CREATE TABLE public.founder_open_times (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  day date NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  note text CHECK (length(note) <= 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_time > start_time)
);
CREATE INDEX founder_open_times_day_idx ON public.founder_open_times (day);

-- What the assistant asks for. It waits for the owner's yes and is on nobody's calendar until then.
CREATE TABLE public.founder_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid REFERENCES public.founder_private_items(id) ON DELETE SET NULL,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 300),
  note text CHECK (length(note) <= 4000),
  day date NOT NULL,
  start_time time NOT NULL,
  minutes integer NOT NULL CHECK (minutes BETWEEN 15 AND 720),
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting','accepted','declined','withdrawn')),
  answer text CHECK (length(answer) <= 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz
);
CREATE INDEX founder_proposals_waiting_idx ON public.founder_proposals (created_at DESC);

-- How often times were asked for. Without a limit, asking again and again would draw the edges of hidden time.
CREATE TABLE public.founder_schedule_tries (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, day date NOT NULL, at timestamptz NOT NULL DEFAULT now());
CREATE INDEX founder_schedule_tries_idx ON public.founder_schedule_tries (day, at);

-- Tells the assistant's open page to read again. It moves only when something they can see changed.
CREATE TABLE public.founder_calendar_tick (singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton), at timestamptz NOT NULL DEFAULT now());
INSERT INTO public.founder_calendar_tick DEFAULT VALUES;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['founder_calendar_rules','founder_series','founder_open_times','founder_proposals','founder_schedule_tries','founder_calendar_tick'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['founder_calendar_rules','founder_series','founder_open_times'] LOOP
    EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING ((SELECT public.founder_side()) = ''owner'') WITH CHECK ((SELECT public.founder_side()) = ''owner'')', t || '_owner', t);
  END LOOP;
END $$;
GRANT SELECT, UPDATE ON public.founder_calendar_rules TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.founder_series TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.founder_open_times TO authenticated;
GRANT SELECT ON public.founder_proposals, public.founder_calendar_tick TO authenticated;
CREATE POLICY founder_proposals_read ON public.founder_proposals FOR SELECT TO authenticated USING (public.founder_can('calendar', 'view'));
CREATE POLICY founder_calendar_tick_read ON public.founder_calendar_tick FOR SELECT TO authenticated USING (public.founder_can('calendar', 'view'));
ALTER PUBLICATION supabase_realtime ADD TABLE public.founder_proposals;
ALTER PUBLICATION supabase_realtime ADD TABLE public.founder_calendar_tick;

-- Asking for a time is what this page is for. It shows nothing by itself: every entry is still private.
UPDATE public.founder_permissions SET level = 'work', updated_at = now() WHERE module = 'calendar' AND level = 'view';

/* ------------------------------------------------------------ the owner's time, with what may be said about each part. Never callable from outside */
CREATE FUNCTION public._founder_time(p_from date, p_to date)
RETURNS TABLE (item uuid, life text, title text, note text, day date, start_min integer, end_min integer, level text, show text[], words text, blocks boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
DECLARE me uuid := (SELECT user_id FROM public.founder_access WHERE side = 'owner'); mine uuid[] := public._founder_teacher();
BEGIN
  RETURN QUERY
  WITH club AS (
    SELECT 'teaching'::text AS life, t.name::text AS title, c.session_date AS day, c.start_time AS s, (extract(epoch FROM c.end_time - c.start_time) / 60)::int AS mins, true AS blocks
      FROM public.class_sessions c JOIN public.class_types t ON t.id = c.class_type_id WHERE c.instructor_id = ANY (mine) AND NOT c.is_cancelled AND c.session_date BETWEEN p_from AND p_to
    UNION ALL
    SELECT 'attending', t.name::text, c.session_date, c.start_time, (extract(epoch FROM c.end_time - c.start_time) / 60)::int, true
      FROM public.class_sessions c JOIN public.class_types t ON t.id = c.class_type_id WHERE NOT c.is_cancelled AND c.session_date BETWEEN p_from AND p_to AND NOT coalesce(c.instructor_id = ANY (mine), false)
        AND EXISTS (SELECT 1 FROM public.class_bookings b WHERE b.session_id = c.id AND b.user_id = me AND b.status::text IN ('confirmed','completed'))
    UNION ALL
    SELECT CASE WHEN coalesce(a.instructor_id = ANY (mine), false) THEN 'client' ELSE 'attending' END, 'Training', (a.starts_at AT TIME ZONE 'America/Detroit')::date, (a.starts_at AT TIME ZONE 'America/Detroit')::time, a.duration_minutes, a.status::text = 'scheduled'
      FROM public.pt_appointments a WHERE (a.instructor_id = ANY (mine) OR a.user_id = me) AND a.status::text IN ('scheduled','completed') AND NOT a.is_waitlist AND (a.starts_at AT TIME ZONE 'America/Detroit')::date BETWEEN p_from AND p_to
    UNION ALL
    SELECT 'attending', 'Spa', s.appointment_date, s.appointment_time, s.duration_minutes, s.completed_at IS NULL
      FROM public.spa_appointments s WHERE s.user_id = me AND s.status !~* 'cancel|no.?show|declin' AND s.appointment_date BETWEEN p_from AND p_to
    UNION ALL
    SELECT 'shift', 'Shift', h.shift_date, h.start_time, ((extract(epoch FROM h.end_time - h.start_time) / 60)::int + 1440) % 1440, true
      FROM public.staff_shifts h WHERE h.user_id = me AND h.status::text = 'scheduled' AND h.shift_date BETWEEN p_from AND p_to
  )
  SELECT i.id, i.life, i.title, i.note, i.item_date, (extract(epoch FROM i.start_time) / 60)::int, (extract(epoch FROM i.start_time) / 60)::int + coalesce(i.minutes, 30),
      CASE WHEN r.hidden THEN 'private' ELSE coalesce(i.visibility, g.visibility, r.level, 'private') END,
      CASE WHEN i.visibility IS NOT NULL THEN i.share_show WHEN g.visibility IS NOT NULL THEN g.share_show ELSE ARRAY['kind'] END,
      CASE WHEN i.visibility IS NOT NULL THEN i.share_words WHEN g.visibility IS NOT NULL THEN g.share_words END,
      i.start_time IS NOT NULL AND i.done_at IS NULL
    FROM public.founder_private_items i LEFT JOIN public.founder_series g ON g.id = i.series_id LEFT JOIN public.founder_calendar_rules r ON r.life = i.life
    WHERE i.kind = 'task' AND i.removed_at IS NULL AND i.item_date BETWEEN p_from AND p_to
  UNION ALL
  SELECT NULL, c.life, c.title, NULL, c.day, (extract(epoch FROM c.s) / 60)::int, (extract(epoch FROM c.s) / 60)::int + c.mins,
      CASE WHEN r.hidden THEN 'private' ELSE coalesce(r.level, 'private') END, CASE c.life WHEN 'teaching' THEN ARRAY['title'] ELSE ARRAY['kind'] END, NULL, c.blocks
    FROM club c LEFT JOIN public.founder_calendar_rules r ON r.life = c.life
  UNION ALL
  -- Work on the shared list with a time. The assistant already sees it there, unless the owner closed that list.
  SELECT NULL, 'given', s.title, NULL, s.item_date, (extract(epoch FROM s.start_time) / 60)::int, (extract(epoch FROM s.start_time) / 60)::int + coalesce(s.minutes, 30),
      CASE WHEN s.revoked_at IS NULL AND EXISTS (SELECT 1 FROM public.founder_permissions WHERE module = 'shared' AND level <> 'none') THEN 'given' ELSE 'private' END, '{}', NULL, true
    FROM public.founder_shared_items s WHERE s.kind = 'task' AND s.assigned = 'owner' AND s.removed_at IS NULL AND s.done_at IS NULL AND s.start_time IS NOT NULL AND s.item_date BETWEEN p_from AND p_to;
END $$;

-- Hidden time is rounded out to the whole hour here, so an answer never lines up with where it really begins or ends.
CREATE FUNCTION public._founder_taken(p_day date, p_start integer, p_end integer, p_except uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public._founder_time(p_day - 1, p_day + 1) t, LATERAL (SELECT (t.day - p_day) * 1440 AS o) z
    WHERE t.blocks AND (p_except IS NULL OR t.item IS DISTINCT FROM p_except)
      AND z.o + CASE WHEN t.level = 'private' THEN (t.start_min / 60) * 60 ELSE t.start_min END < p_end
      AND z.o + CASE WHEN t.level = 'private' THEN ((t.end_min + 59) / 60) * 60 ELSE t.end_min END > p_start)
$$;

/* ------------------------------------------------------------ what the assistant sees. The owner gets the very same answer, as a preview */
CREATE FUNCTION public.founder_calendar(p_from date, p_to date) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE t date := (now() AT TIME ZONE 'America/Detroit')::date; v_open boolean;
BEGIN
  IF public.founder_side() IS NULL THEN RAISE EXCEPTION 'Dashboard access required'; END IF;
  IF p_to < p_from OR p_to - p_from > 62 THEN RAISE EXCEPTION 'Choose a shorter stretch of days'; END IF;
  -- The preview follows the assistant's own permission, so the owner sees an empty page when they would.
  v_open := EXISTS (SELECT 1 FROM public.founder_permissions WHERE module = 'calendar' AND level <> 'none');
  IF NOT v_open THEN RETURN jsonb_build_object('open', false, 'entries', '[]'::jsonb, 'times', '[]'::jsonb, 'proposals', '[]'::jsonb); END IF;
  RETURN jsonb_build_object('open', true,
    'entries', coalesce((SELECT jsonb_agg(e ORDER BY e->>'day', (e->>'start')::int NULLS FIRST) FROM (
      SELECT jsonb_build_object('level', x.level, 'day', x.day, 'start', x.start_min, 'end', x.end_min,
        -- A busy block carries no id and no words.
        'id', CASE WHEN x.level <> 'busy' THEN x.item END,
        'title', CASE x.level WHEN 'busy' THEN 'Unavailable' WHEN 'limited' THEN coalesce(nullif(btrim(x.words), ''), CASE WHEN 'title' = ANY (x.show) THEN x.title WHEN 'kind' = ANY (x.show) THEN k.name ELSE 'Appointment' END) ELSE x.title END,
        'note', CASE WHEN x.level IN ('shared','collab') OR (x.level = 'limited' AND 'note' = ANY (x.show)) THEN x.note END) AS e
      FROM public._founder_time(p_from, p_to) x LEFT JOIN (VALUES ('office','Office work'),('content','Making content'),('training','Own training'),('protected','Protected time'),('personal','Personal'),('teaching','Teaching'),('client','With a client'),('shift','On shift')) k(life, name) ON k.life = x.life
      WHERE x.level IN ('busy','limited','shared','collab') AND (x.level <> 'busy' OR x.start_min IS NOT NULL)) q), '[]'),
    'times', coalesce((SELECT jsonb_agg(jsonb_build_object('id', o.id, 'day', o.day, 'start', (extract(epoch FROM o.start_time) / 60)::int, 'end', (extract(epoch FROM o.end_time) / 60)::int, 'note', o.note) ORDER BY o.day, o.start_time)
      FROM public.founder_open_times o WHERE o.day BETWEEN greatest(p_from, t) AND p_to), '[]'),
    'proposals', coalesce((SELECT jsonb_agg(jsonb_build_object('id', p.id, 'title', p.title, 'note', p.note, 'day', p.day, 'start', (extract(epoch FROM p.start_time) / 60)::int, 'minutes', p.minutes, 'status', p.status, 'answer', p.answer, 'change', p.item_id IS NOT NULL, 'created_at', p.created_at) ORDER BY p.created_at DESC)
      FROM (SELECT * FROM public.founder_proposals WHERE status = 'waiting' OR created_at > now() - interval '30 days' ORDER BY created_at DESC LIMIT 60) p), '[]'));
END $$;

/* ------------------------------------------------------------ asking for a time */
-- Answers 'yes', 'taken' or 'limit'. It never says why, and once the limit is reached it stops looking, so more asking teaches nothing.
CREATE FUNCTION public._founder_try(p_day date, p_start time, p_minutes integer, p_except uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s int := (extract(epoch FROM p_start) / 60)::int;
BEGIN
  IF p_day IS NULL OR p_start IS NULL OR p_minutes IS NULL OR p_minutes NOT BETWEEN 15 AND 720 OR s % 5 <> 0 THEN RAISE EXCEPTION 'Choose a day, a time and how long'; END IF;
  IF p_day + p_start < now() AT TIME ZONE 'America/Detroit' THEN RAISE EXCEPTION 'That time has already passed'; END IF;
  IF p_day > (now() AT TIME ZONE 'America/Detroit')::date + 366 THEN RAISE EXCEPTION 'Choose a day within the next year'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('founder_schedule_tries'));
  IF (SELECT count(*) FROM public.founder_schedule_tries WHERE day = p_day AND at > now() - interval '24 hours') >= 4
    OR (SELECT count(*) FROM public.founder_schedule_tries WHERE day = p_day) >= 10
    OR (SELECT count(*) FROM public.founder_schedule_tries WHERE at > now() - interval '24 hours') >= 15 THEN RETURN 'limit'; END IF;
  INSERT INTO public.founder_schedule_tries (day) VALUES (p_day);
  RETURN CASE WHEN public._founder_taken(p_day, s, s + p_minutes, p_except) THEN 'taken' ELSE 'yes' END;
END $$;

CREATE FUNCTION public._founder_assistant_works() RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN IF public.founder_side() IS DISTINCT FROM 'assistant' OR NOT public.founder_can('calendar', 'work') THEN RAISE EXCEPTION 'The owner has not opened that to you'; END IF; END $$;

CREATE FUNCTION public.founder_propose(p_title text, p_note text, p_day date, p_start time, p_minutes integer, p_item uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v text; v_id uuid;
BEGIN
  PERFORM public._founder_assistant_works();
  IF length(btrim(coalesce(p_title, ''))) = 0 THEN RAISE EXCEPTION 'Say what it is for'; END IF;
  -- The same words whether the entry is hidden or was never there.
  IF p_item IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.founder_private_items i, LATERAL public._founder_time(i.item_date, i.item_date) x WHERE i.id = p_item AND x.item = p_item AND x.level IN ('limited','shared','collab')) THEN
    RAISE EXCEPTION 'That one isn''t shared with you'; END IF;
  IF (SELECT count(*) FROM public.founder_proposals WHERE status = 'waiting') >= 25 THEN RAISE EXCEPTION 'There are already 25 waiting for an answer'; END IF;
  v := public._founder_try(p_day, p_start, p_minutes, p_item);
  IF v <> 'yes' THEN RETURN jsonb_build_object('ok', false, 'why', v); END IF;
  INSERT INTO public.founder_proposals (item_id, title, note, day, start_time, minutes) VALUES (p_item, btrim(p_title), nullif(btrim(p_note), ''), p_day, p_start, p_minutes) RETURNING id INTO v_id;
  RETURN jsonb_build_object('ok', true, 'id', v_id);
END $$;

CREATE FUNCTION public.founder_proposal_withdraw(p_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public._founder_assistant_works();
  UPDATE public.founder_proposals SET status = 'withdrawn', decided_at = now() WHERE id = p_id AND status = 'waiting';
  IF NOT FOUND THEN RAISE EXCEPTION 'That one was already answered'; END IF;
END $$;

-- Only an entry the owner made collaborative can be changed, and a new time is checked like any other.
CREATE FUNCTION public.founder_calendar_change(p_item uuid, p_title text, p_note text, p_day date, p_start time, p_minutes integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o public.founder_private_items; v text;
BEGIN
  PERFORM public._founder_assistant_works();
  SELECT i.* INTO o FROM public.founder_private_items i WHERE i.id = p_item AND i.removed_at IS NULL AND i.kind = 'task' FOR UPDATE;
  IF o.id IS NULL OR NOT EXISTS (SELECT 1 FROM public._founder_time(o.item_date, o.item_date) x WHERE x.item = p_item AND x.level = 'collab') THEN RAISE EXCEPTION 'That one isn''t open for you to change'; END IF;
  IF length(btrim(coalesce(p_title, ''))) = 0 OR p_day IS NULL THEN RAISE EXCEPTION 'It needs a name and a day'; END IF;
  IF (p_day, p_start, p_minutes) IS DISTINCT FROM (o.item_date, o.start_time, o.minutes) AND p_start IS NOT NULL THEN
    v := public._founder_try(p_day, p_start, p_minutes, p_item);
    IF v <> 'yes' THEN RETURN jsonb_build_object('ok', false, 'why', v); END IF;
  END IF;
  UPDATE public.founder_private_items SET title = btrim(p_title), note = nullif(btrim(p_note), ''), item_date = p_day, start_time = p_start, minutes = CASE WHEN p_start IS NULL THEN NULL ELSE p_minutes END WHERE id = p_item;
  INSERT INTO public.founder_log (side, about, about_id, what, detail) VALUES ('assistant', 'calendar', p_item::text, 'changed', jsonb_build_object('title', o.title, 'note', o.note, 'day', o.item_date, 'start', o.start_time, 'minutes', o.minutes));
  RETURN jsonb_build_object('ok', true);
END $$;

-- The owner's answer. A clash is named to them, and only to them, before anything is saved.
CREATE FUNCTION public.founder_proposal_answer(p_id uuid, p_yes boolean, p_words text DEFAULT NULL, p_life text DEFAULT 'office', p_visibility text DEFAULT 'shared', p_anyway boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.founder_proposals; s int; v_with jsonb; v_id uuid;
BEGIN
  PERFORM public._founder_owner_only();
  SELECT * INTO p FROM public.founder_proposals WHERE id = p_id FOR UPDATE;
  IF p.id IS NULL OR p.status <> 'waiting' THEN RAISE EXCEPTION 'That one was withdrawn or already answered'; END IF;
  IF p_yes THEN
    s := (extract(epoch FROM p.start_time) / 60)::int;
    SELECT jsonb_agg(t.title ORDER BY t.start_min) INTO v_with FROM public._founder_time(p.day - 1, p.day + 1) t
      WHERE t.blocks AND (p.item_id IS NULL OR t.item IS DISTINCT FROM p.item_id) AND (t.day - p.day) * 1440 + t.start_min < s + p.minutes AND (t.day - p.day) * 1440 + t.end_min > s;
    IF v_with IS NOT NULL AND NOT p_anyway THEN RETURN jsonb_build_object('ok', false, 'with', v_with); END IF;
    IF p.item_id IS NOT NULL THEN
      -- Their words may be less than the owner's own, so only the time moves.
      UPDATE public.founder_private_items SET item_date = p.day, start_time = p.start_time, minutes = p.minutes WHERE id = p.item_id AND removed_at IS NULL RETURNING id INTO v_id;
      IF v_id IS NULL THEN RAISE EXCEPTION 'That appointment is no longer on your calendar'; END IF;
    ELSE
      INSERT INTO public.founder_private_items (kind, title, note, item_date, start_time, minutes, life, visibility) VALUES ('task', p.title, p.note, p.day, p.start_time, p.minutes, p_life, p_visibility) RETURNING id INTO v_id;
    END IF;
  END IF;
  UPDATE public.founder_proposals SET status = CASE WHEN p_yes THEN 'accepted' ELSE 'declined' END, answer = nullif(btrim(p_words), ''), decided_at = now() WHERE id = p_id;
  INSERT INTO public.founder_log (side, about, about_id, what) VALUES ('owner', 'calendar', p_id::text, CASE WHEN p_yes THEN 'time accepted' ELSE 'time declined' END);
  RETURN jsonb_build_object('ok', true, 'item', v_id);
END $$;

/* ------------------------------------------------------------ no side door */
-- Putting a time on the owner's list would skip the check, and a refusal there could not be counted. So a time for the owner is always asked for.
CREATE FUNCTION public.founder_shared_time() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF pg_trigger_depth() > 1 OR NEW.kind <> 'task' OR NEW.assigned <> 'owner' OR NEW.start_time IS NULL OR public.founder_side() IS DISTINCT FROM 'assistant' THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN RAISE EXCEPTION 'Ask for a time from the Calendar, so it can be checked first'; END IF;
  -- Handing work back keeps the day and drops the time.
  IF OLD.assigned <> 'owner' THEN NEW.start_time := NULL; NEW.minutes := NULL; RETURN NEW; END IF;
  IF (NEW.item_date, NEW.start_time, NEW.minutes) IS DISTINCT FROM (OLD.item_date, OLD.start_time, OLD.minutes) THEN RAISE EXCEPTION 'Ask for a time from the Calendar, so it can be checked first'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER founder_shared_time BEFORE INSERT OR UPDATE ON public.founder_shared_items FOR EACH ROW EXECUTE FUNCTION public.founder_shared_time();

/* ------------------------------------------------------------ telling the open page to read again */
CREATE FUNCTION public.founder_tick() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE seen boolean := true;
BEGIN
  IF TG_TABLE_NAME = 'founder_private_items' THEN
    -- A change to something hidden says nothing at all, not even that something changed.
    seen := false;
    IF TG_OP <> 'DELETE' THEN seen := NEW.kind = 'task' AND NEW.item_date IS NOT NULL AND public._founder_item_level(NEW.life, NEW.visibility, NEW.series_id) <> 'private'; END IF;
    IF TG_OP <> 'INSERT' AND NOT seen THEN seen := OLD.kind = 'task' AND OLD.item_date IS NOT NULL AND public._founder_item_level(OLD.life, OLD.visibility, OLD.series_id) <> 'private'; END IF;
  END IF;
  IF seen THEN UPDATE public.founder_calendar_tick SET at = clock_timestamp(); END IF;
  RETURN NULL;
END $$;
CREATE FUNCTION public._founder_item_level(p_life text, p_visibility text, p_series uuid) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN r.hidden THEN 'private' ELSE coalesce(p_visibility, (SELECT visibility FROM public.founder_series WHERE id = p_series), r.level, 'private') END
  FROM (SELECT 1) one LEFT JOIN public.founder_calendar_rules r ON r.life = p_life
$$;
CREATE TRIGGER founder_private_items_tick AFTER INSERT OR UPDATE OR DELETE ON public.founder_private_items FOR EACH ROW EXECUTE FUNCTION public.founder_tick();
CREATE TRIGGER founder_series_tick AFTER UPDATE ON public.founder_series FOR EACH ROW WHEN (OLD.* IS DISTINCT FROM NEW.*) EXECUTE FUNCTION public.founder_tick();
CREATE TRIGGER founder_rules_tick AFTER UPDATE ON public.founder_calendar_rules FOR EACH ROW WHEN (OLD.* IS DISTINCT FROM NEW.*) EXECUTE FUNCTION public.founder_tick();
CREATE TRIGGER founder_open_times_tick AFTER INSERT OR DELETE ON public.founder_open_times FOR EACH ROW EXECUTE FUNCTION public.founder_tick();

DO $$
DECLARE f regprocedure;
BEGIN
  FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public'
      AND p.proname IN ('_founder_time','_founder_taken','_founder_try','_founder_assistant_works','_founder_item_level','founder_tick','founder_shared_time','founder_calendar','founder_propose','founder_proposal_withdraw','founder_calendar_change','founder_proposal_answer') LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f);
  END LOOP;
END $$;
GRANT EXECUTE ON FUNCTION public.founder_calendar(date,date), public.founder_propose(text,text,date,time,integer,uuid), public.founder_proposal_withdraw(uuid), public.founder_calendar_change(uuid,text,text,date,time,integer),
  public.founder_proposal_answer(uuid,boolean,text,text,text,boolean) TO authenticated;
