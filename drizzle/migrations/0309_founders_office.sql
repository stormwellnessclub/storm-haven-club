-- The Founder's Office: one shared foundation for the owner's time, thoughts, shared work, cases, memory and campaigns.
-- Everything is added beside what exists; no existing row is changed or removed.

/* ------------------------------------------------------------ agents: adding one is a row here, not a new structure */
CREATE TABLE public.founder_agents (
  key text PRIMARY KEY CHECK (key ~ '^[a-z_]{2,40}$'),
  name text NOT NULL,
  department text NOT NULL CHECK (department IN ('office','members','finance','spa','programming','operations','marketing','brand')),
  owner_only boolean NOT NULL DEFAULT true,
  sources text[] NOT NULL DEFAULT '{}',
  active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0
);
INSERT INTO public.founder_agents (key, name, department, owner_only, sources, sort_order) VALUES
  ('chief','Chief of staff','office',false,'{schedule,classes,quiet_classes,waitlists,spa,shifts,money,cafe,events,cases}',0),
  ('programming','Classes and training','programming',true,'{schedule,classes,quiet_classes,waitlists}',10),
  ('members','Member care','members',true,'{classes,waitlists}',20),
  ('spa','Spa Aella','spa',true,'{spa,shifts}',30),
  ('finance','Money and payroll','finance',true,'{money,cafe,shifts}',40),
  ('operations','Operations and café','operations',true,'{shifts,cafe,classes}',50),
  ('events','Events','marketing',false,'{events,classes}',60),
  ('marketing','Marketing director','marketing',false,'{events,classes,quiet_classes,spa}',70),
  ('planner','Content planner','marketing',false,'{events}',71),('audience','Audience researcher','marketing',false,'{}',72),
  ('voice','Brand voice','marketing',false,'{}',73),('reels','Reels and carousels','marketing',false,'{events}',74),
  ('campaigns','Emails and launches','marketing',false,'{events,classes,spa}',75),('growth','Growth analyst','marketing',false,'{classes,events}',76),
  ('design','Photo and design','marketing',false,'{}',77),('community','Community and reviews','marketing',false,'{}',78),
  ('search','Google and search','marketing',false,'{}',79),('ads','Ads specialist','marketing',false,'{}',80),
  ('partners','Partners and press','marketing',false,'{events}',81),
  ('brand','Storm Durant','brand',true,'{}',90);
ALTER TABLE public.founder_agent_runs DROP CONSTRAINT founder_agent_runs_agent_check;
ALTER TABLE public.founder_agent_runs ADD CONSTRAINT founder_agent_runs_agent_fkey FOREIGN KEY (agent) REFERENCES public.founder_agents(key) ON UPDATE CASCADE;

/* ------------------------------------------------------------ the owner's choices */
ALTER TABLE public.founder_settings
  ADD COLUMN day_start time NOT NULL DEFAULT '06:30',
  ADD COLUMN day_end time NOT NULL DEFAULT '18:00',
  ADD COLUMN buffer_minutes integer NOT NULL DEFAULT 15 CHECK (buffer_minutes BETWEEN 0 AND 60),
  ADD COLUMN max_run_minutes integer NOT NULL DEFAULT 180 CHECK (max_run_minutes BETWEEN 60 AND 600),
  ADD COLUMN max_work_minutes integer NOT NULL DEFAULT 480 CHECK (max_work_minutes BETWEEN 60 AND 900),
  ADD COLUMN decisions_a_day integer NOT NULL DEFAULT 5 CHECK (decisions_a_day BETWEEN 1 AND 20),
  ADD COLUMN jobs_a_day integer NOT NULL DEFAULT 40 CHECK (jobs_a_day BETWEEN 0 AND 200),
  ADD COLUMN paused boolean NOT NULL DEFAULT false,
  ADD COLUMN metrics text[] NOT NULL DEFAULT '{classes,spa,cafe,money}',
  ADD COLUMN instructor_id uuid,
  ADD COLUMN thought_draft text CHECK (length(thought_draft) <= 20000);
ALTER TABLE public.founder_private_items ADD COLUMN life text NOT NULL DEFAULT 'office' CHECK (life IN ('office','content','training','protected','personal'));

CREATE OR REPLACE FUNCTION public.founder_agent_start(p_agent text, p_ask text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_side text := public.founder_side(); v_id uuid; v_agent public.founder_agents; v_set public.founder_settings;
BEGIN
  IF v_side IS NULL THEN RAISE EXCEPTION 'Dashboard access required'; END IF;
  SELECT * INTO v_agent FROM public.founder_agents WHERE key = p_agent AND active;
  IF NOT FOUND THEN RAISE EXCEPTION 'That agent isn''t on the team'; END IF;
  IF v_side <> 'owner' AND v_agent.owner_only THEN RAISE EXCEPTION 'That agent works only for the owner'; END IF;
  SELECT * INTO v_set FROM public.founder_settings;
  IF v_set.paused THEN RAISE EXCEPTION 'All agents are paused. The owner can start them again in Agents.'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('founder_agent_start'));
  IF (SELECT count(*) FROM public.founder_agent_runs
      WHERE status <> 'failed' AND created_at >= (date_trunc('day', now() AT TIME ZONE 'America/Detroit') AT TIME ZONE 'America/Detroit')) >= v_set.jobs_a_day THEN
    RAISE EXCEPTION 'Your team has done % jobs today, which is the daily limit. It starts again tomorrow.', v_set.jobs_a_day;
  END IF;
  INSERT INTO public.founder_agent_runs (side, agent, ask) VALUES (v_side, p_agent, btrim(p_ask)) RETURNING id INTO v_id;
  RETURN v_id;
END $$;

/* ------------------------------------------------------------ the record of what happened. It can only be added to. */
CREATE TABLE public.founder_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  side text,
  about text NOT NULL,
  about_id text NOT NULL,
  what text NOT NULL,
  detail jsonb NOT NULL DEFAULT '{}'
);
CREATE INDEX founder_log_about_idx ON public.founder_log (about, about_id, at DESC);
CREATE FUNCTION public.founder_log_locked() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN RAISE EXCEPTION 'This record can only be added to'; END $$;
CREATE TRIGGER founder_log_locked BEFORE UPDATE OR DELETE ON public.founder_log FOR EACH ROW EXECUTE FUNCTION public.founder_log_locked();

/* ------------------------------------------------------------ thoughts: the original words are never changed */
CREATE TABLE public.founder_thoughts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  words text NOT NULL CHECK (length(btrim(words)) BETWEEN 1 AND 20000),
  spoken boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.founder_thought_parts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  thought_id uuid NOT NULL REFERENCES public.founder_thoughts(id),
  words text NOT NULL CHECK (length(btrim(words)) BETWEEN 1 AND 4000),
  goes_to text NOT NULL DEFAULT 'private' CHECK (goes_to IN ('private','assistant','agent')),
  agent text REFERENCES public.founder_agents(key),
  pile text NOT NULL DEFAULT 'decide' CHECK (pile IN ('now','assistant','personal','idea','agent','decide')),
  item_date date,
  day_words text,
  hold boolean NOT NULL DEFAULT false,
  why text,
  state text NOT NULL DEFAULT 'open' CHECK (state IN ('open','routed','archived')),
  routed_table text CHECK (routed_table IN ('mine','shared','run','campaign')),
  routed_id uuid,
  earlier jsonb NOT NULL DEFAULT '[]',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (routed_table, routed_id)
);
CREATE INDEX founder_thought_parts_open_idx ON public.founder_thought_parts (state, created_at DESC);
CREATE FUNCTION public.founder_part_keep() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at := now(); NEW.thought_id := OLD.thought_id; NEW.earlier := OLD.earlier;
  IF NEW.words IS DISTINCT FROM OLD.words THEN NEW.earlier := OLD.earlier || jsonb_build_object('words', OLD.words, 'at', now()); END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER founder_part_keep BEFORE UPDATE ON public.founder_thought_parts FOR EACH ROW EXECUTE FUNCTION public.founder_part_keep();

/* ------------------------------------------------------------ work shared with the assistant */
ALTER TABLE public.founder_shared_items
  ADD COLUMN access text NOT NULL DEFAULT 'own' CHECK (access IN ('reply','own','time')),
  ADD COLUMN stage text NOT NULL DEFAULT 'shared' CHECK (stage IN ('shared','accepted','working','blocked','review','returned','done')),
  ADD COLUMN needs_review boolean NOT NULL DEFAULT false,
  ADD COLUMN revoked_at timestamptz,
  ADD COLUMN case_id uuid;
UPDATE public.founder_shared_items SET stage = 'done' WHERE done_at IS NOT NULL;

CREATE OR REPLACE FUNCTION public.founder_shared_stamp() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_side text := public.founder_side(); v_was text;
BEGIN
  NEW.updated_at := now();
  IF TG_OP = 'INSERT' THEN
    NEW.created_by := v_side; NEW.revoked_at := NULL;
    IF v_side = 'assistant' THEN NEW.access := 'own'; NEW.needs_review := false; NEW.case_id := NULL; END IF;
    IF NEW.done_at IS NULL THEN NEW.done_by := NULL; ELSE NEW.done_at := now(); NEW.done_by := v_side; NEW.stage := 'done'; END IF;
    RETURN NEW;
  END IF;
  NEW.created_by := OLD.created_by; v_was := OLD.stage;
  IF v_side = 'assistant' THEN
    -- What was shared, and on what terms, is the owner's to change.
    IF (NEW.access, NEW.needs_review, NEW.case_id, NEW.revoked_at) IS DISTINCT FROM (OLD.access, OLD.needs_review, OLD.case_id, OLD.revoked_at) THEN RAISE EXCEPTION 'Only the owner can change what is shared'; END IF;
    IF OLD.access <> 'own' AND (NEW.title, NEW.note, NEW.item_date, NEW.start_time, NEW.minutes, NEW.assigned, NEW.urgent, NEW.done_at, NEW.removed_at, NEW.stage)
       IS DISTINCT FROM (OLD.title, OLD.note, OLD.item_date, OLD.start_time, OLD.minutes, OLD.assigned, OLD.urgent, OLD.done_at, OLD.removed_at, OLD.stage) THEN
      RAISE EXCEPTION 'This one was shared for a reply only'; END IF;
    IF OLD.created_by = 'owner' AND NEW.removed_at IS DISTINCT FROM OLD.removed_at THEN RAISE EXCEPTION 'Only the owner can remove this'; END IF;
    IF NEW.stage IS DISTINCT FROM OLD.stage AND NEW.stage NOT IN ('accepted','working','blocked','review','done') THEN RAISE EXCEPTION 'Only the owner can do that'; END IF;
    -- Finished work the owner asked to see goes back to them first.
    IF OLD.needs_review AND OLD.done_at IS NULL AND (NEW.done_at IS NOT NULL OR NEW.stage = 'done') THEN NEW.done_at := NULL; NEW.stage := 'review'; END IF;
  END IF;
  IF NEW.stage = 'done' AND OLD.stage <> 'done' AND NEW.done_at IS NULL THEN NEW.done_at := now(); END IF;
  IF NEW.done_at IS NOT NULL AND OLD.done_at IS NULL THEN NEW.stage := 'done'; END IF;
  IF NEW.done_at IS NULL AND NEW.stage = 'done' THEN NEW.stage := 'working'; END IF;
  IF NEW.stage IN ('returned','accepted','working') AND OLD.stage = 'done' THEN NEW.done_at := NULL; END IF;
  IF NEW.done_at IS NULL THEN NEW.done_by := NULL;
  ELSIF OLD.done_at IS NULL THEN NEW.done_at := now(); NEW.done_by := v_side;
  ELSE NEW.done_by := OLD.done_by; END IF;
  IF NEW.stage IS DISTINCT FROM v_was THEN INSERT INTO public.founder_log (side, about, about_id, what, detail) VALUES (v_side, 'shared', NEW.id::text, NEW.stage, jsonb_build_object('from', v_was)); END IF;
  IF NEW.revoked_at IS DISTINCT FROM OLD.revoked_at THEN INSERT INTO public.founder_log (side, about, about_id, what) VALUES (v_side, 'shared', NEW.id::text, CASE WHEN NEW.revoked_at IS NULL THEN 'shared again' ELSE 'taken back' END); END IF;
  -- Taking a case's work back reopens the case, as a new version, so it can be answered again.
  IF NEW.revoked_at IS NOT NULL AND OLD.revoked_at IS NULL AND NEW.case_id IS NOT NULL THEN
    UPDATE public.founder_cases SET state = 'ready', version = version + 1, updated_at = now() WHERE id = NEW.case_id AND state IN ('approved','following'); END IF;
  RETURN NEW;
END $$;
CREATE FUNCTION public.founder_shared_added() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN INSERT INTO public.founder_log (side, about, about_id, what) VALUES (public.founder_side(), 'shared', NEW.id::text, 'shared'); RETURN NULL; END $$;
CREATE TRIGGER founder_shared_added AFTER INSERT ON public.founder_shared_items FOR EACH ROW EXECUTE FUNCTION public.founder_shared_added();

DROP POLICY founder_shared_both ON public.founder_shared_items;
CREATE POLICY founder_shared_owner ON public.founder_shared_items FOR ALL TO authenticated
  USING ((SELECT public.founder_side()) = 'owner') WITH CHECK ((SELECT public.founder_side()) = 'owner');
-- Taking something back closes it for the assistant at once, on every table that hangs from it.
CREATE POLICY founder_shared_assistant ON public.founder_shared_items FOR ALL TO authenticated
  USING ((SELECT public.founder_side()) = 'assistant' AND revoked_at IS NULL) WITH CHECK ((SELECT public.founder_side()) = 'assistant' AND revoked_at IS NULL);

CREATE FUNCTION public.founder_can_open(p_item uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE public.founder_side() WHEN 'owner' THEN EXISTS (SELECT 1 FROM public.founder_shared_items WHERE id = p_item)
    WHEN 'assistant' THEN EXISTS (SELECT 1 FROM public.founder_shared_items WHERE id = p_item AND revoked_at IS NULL AND removed_at IS NULL) ELSE false END
$$;
CREATE TABLE public.founder_shared_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES public.founder_shared_items(id),
  side text NOT NULL DEFAULT '' CHECK (side IN ('owner','assistant')),
  words text NOT NULL CHECK (length(btrim(words)) BETWEEN 1 AND 4000),
  seen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX founder_shared_messages_item_idx ON public.founder_shared_messages (item_id, created_at);
CREATE TABLE public.founder_shared_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES public.founder_shared_items(id),
  side text NOT NULL DEFAULT '' CHECK (side IN ('owner','assistant')),
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 200),
  path text NOT NULL UNIQUE,
  bytes bigint NOT NULL CHECK (bytes BETWEEN 1 AND 20971520),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX founder_shared_files_item_idx ON public.founder_shared_files (item_id);
CREATE FUNCTION public.founder_side_stamp() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN NEW.side := public.founder_side(); NEW.created_at := now(); RETURN NEW; END $$;
CREATE TRIGGER founder_shared_messages_stamp BEFORE INSERT ON public.founder_shared_messages FOR EACH ROW EXECUTE FUNCTION public.founder_side_stamp();
CREATE TRIGGER founder_shared_files_stamp BEFORE INSERT ON public.founder_shared_files FOR EACH ROW EXECUTE FUNCTION public.founder_side_stamp();

INSERT INTO storage.buckets (id, name, public) VALUES ('founder-shared', 'founder-shared', false) ON CONFLICT (id) DO NOTHING;
CREATE FUNCTION public.founder_file_item(p_path text) RETURNS uuid LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
BEGIN RETURN split_part(p_path, '/', 1)::uuid; EXCEPTION WHEN others THEN RETURN NULL; END $$;
CREATE POLICY founder_shared_files_open ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'founder-shared' AND public.founder_can_open(public.founder_file_item(name)));
CREATE POLICY founder_shared_files_add ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'founder-shared' AND public.founder_can_open(public.founder_file_item(name)));

/* ------------------------------------------------------------ cases: one matter, its proof, one recommendation, one answer */
CREATE TABLE public.founder_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  finder text NOT NULL,
  agent text NOT NULL REFERENCES public.founder_agents(key),
  title text NOT NULL,
  summary text NOT NULL,
  evidence jsonb NOT NULL DEFAULT '[]',
  unknowns text[] NOT NULL DEFAULT '{}',
  options jsonb NOT NULL DEFAULT '[]',
  proposal text NOT NULL DEFAULT '',
  on_yes jsonb NOT NULL DEFAULT '{"do":"note"}',
  if_silent text,
  version integer NOT NULL DEFAULT 1,
  rank integer NOT NULL DEFAULT 50 CHECK (rank BETWEEN 0 AND 100),
  state text NOT NULL DEFAULT 'ready' CHECK (state IN ('ready','later','declined','approved','following','verified','gone')),
  later_until date,
  measure jsonb,
  result text,
  checked_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX founder_cases_state_idx ON public.founder_cases (state, rank DESC);
CREATE TABLE public.founder_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES public.founder_cases(id),
  version integer NOT NULL,
  decision text NOT NULL CHECK (decision IN ('yes','no','later','handed')),
  words text NOT NULL,
  changed boolean NOT NULL DEFAULT false,
  reason text CHECK (length(reason) <= 1000),
  made_item uuid,
  decided_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX founder_approvals_case_idx ON public.founder_approvals (case_id, decided_at DESC);
CREATE TRIGGER founder_approvals_locked BEFORE UPDATE OR DELETE ON public.founder_approvals FOR EACH ROW EXECUTE FUNCTION public.founder_log_locked();
ALTER TABLE public.founder_shared_items ADD CONSTRAINT founder_shared_items_case_fkey FOREIGN KEY (case_id) REFERENCES public.founder_cases(id);
ALTER TABLE public.founder_agent_runs ADD COLUMN case_id uuid REFERENCES public.founder_cases(id);

/* ------------------------------------------------------------ what the agents have been taught */
CREATE TABLE public.founder_memory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope text NOT NULL DEFAULT 'everyone' CHECK (length(scope) BETWEEN 2 AND 40),
  rule text NOT NULL CHECK (length(btrim(rule)) BETWEEN 3 AND 500),
  came_from text CHECK (length(came_from) <= 200),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

/* ------------------------------------------------------------ campaigns: one plan and its pieces, used by this desk and by the marketing portal later */
CREATE TABLE public.campaign_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand text NOT NULL DEFAULT 'club' CHECK (brand IN ('club','durant')),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 160),
  brief text NOT NULL DEFAULT '' CHECK (length(brief) <= 6000),
  audience text NOT NULL DEFAULT '' CHECK (length(audience) <= 400),
  goal text NOT NULL DEFAULT '' CHECK (length(goal) <= 400),
  starts_on date,
  ends_on date,
  paused boolean NOT NULL DEFAULT false,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.campaign_pieces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES public.campaign_plans(id),
  channel text NOT NULL CHECK (channel IN ('instagram','story','reel','email','text','website','print','video')),
  title text NOT NULL DEFAULT '' CHECK (length(title) <= 200),
  words text NOT NULL DEFAULT '' CHECK (length(words) <= 9000),
  picture text NOT NULL DEFAULT '' CHECK (length(picture) <= 2000),
  day date,
  version integer NOT NULL DEFAULT 1,
  approved_version integer,
  approved_at timestamptz,
  done_at timestamptz,
  studio_id uuid REFERENCES public.marketing_campaigns(id) ON DELETE SET NULL,
  result text CHECK (length(result) <= 1000),
  removed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX campaign_pieces_plan_idx ON public.campaign_pieces (plan_id) WHERE removed_at IS NULL;
CREATE INDEX campaign_pieces_day_idx ON public.campaign_pieces (day) WHERE removed_at IS NULL;
CREATE TABLE public.campaign_piece_versions (
  piece_id uuid NOT NULL REFERENCES public.campaign_pieces(id),
  version integer NOT NULL,
  title text NOT NULL, words text NOT NULL, picture text NOT NULL,
  saved_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (piece_id, version)
);
CREATE TRIGGER campaign_piece_versions_locked BEFORE UPDATE OR DELETE ON public.campaign_piece_versions FOR EACH ROW EXECUTE FUNCTION public.founder_log_locked();
-- A yes belongs to the exact words that were read. Changing them ends it.
CREATE FUNCTION public.campaign_piece_keep() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.updated_at := now();
  IF TG_OP = 'INSERT' THEN NEW.version := 1; NEW.approved_version := NULL; NEW.approved_at := NULL; RETURN NEW; END IF;
  NEW.version := OLD.version; NEW.plan_id := OLD.plan_id;
  IF (NEW.channel, NEW.title, NEW.words, NEW.picture) IS DISTINCT FROM (OLD.channel, OLD.title, OLD.words, OLD.picture) THEN
    IF OLD.done_at IS NOT NULL THEN RAISE EXCEPTION 'This already went out. Make a new piece instead'; END IF;
    NEW.version := OLD.version + 1; NEW.approved_version := NULL; NEW.approved_at := NULL; NEW.studio_id := NULL;
  ELSIF NEW.approved_version IS DISTINCT FROM OLD.approved_version OR NEW.approved_at IS DISTINCT FROM OLD.approved_at THEN
    IF public.founder_side() IS DISTINCT FROM 'owner' THEN RAISE EXCEPTION 'Only the owner approves'; END IF;
    IF NEW.approved_version IS NOT NULL AND NEW.approved_version <> OLD.version THEN RAISE EXCEPTION 'The words changed. Read the latest version first'; END IF;
    IF NEW.approved_version IS NOT NULL AND length(btrim(NEW.words)) = 0 THEN RAISE EXCEPTION 'There is nothing written yet'; END IF;
    NEW.approved_at := CASE WHEN NEW.approved_version IS NULL THEN NULL ELSE now() END;
  END IF;
  IF NEW.done_at IS NOT NULL AND OLD.done_at IS NULL AND NEW.approved_version IS DISTINCT FROM NEW.version THEN RAISE EXCEPTION 'This needs the owner''s yes first'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER campaign_piece_keep BEFORE INSERT OR UPDATE ON public.campaign_pieces FOR EACH ROW EXECUTE FUNCTION public.campaign_piece_keep();
CREATE FUNCTION public.campaign_piece_save() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.campaign_piece_versions (piece_id, version, title, words, picture) VALUES (NEW.id, NEW.version, NEW.title, NEW.words, NEW.picture) ON CONFLICT DO NOTHING;
  IF TG_OP = 'UPDATE' AND NEW.approved_version IS DISTINCT FROM OLD.approved_version THEN
    INSERT INTO public.founder_log (side, about, about_id, what, detail) VALUES (public.founder_side(), 'piece', NEW.id::text, CASE WHEN NEW.approved_version IS NULL THEN 'approval ended' ELSE 'approved' END, jsonb_build_object('version', NEW.version)); END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER campaign_piece_save AFTER INSERT OR UPDATE ON public.campaign_pieces FOR EACH ROW EXECUTE FUNCTION public.campaign_piece_save();
CREATE TRIGGER campaign_plans_touch BEFORE UPDATE ON public.campaign_plans FOR EACH ROW EXECUTE FUNCTION public.founder_touch();

/* ------------------------------------------------------------ who may open what */
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['founder_agents','founder_log','founder_thoughts','founder_thought_parts','founder_shared_messages','founder_shared_files','founder_cases','founder_approvals','founder_memory','campaign_plans','campaign_pieces','campaign_piece_versions'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  END LOOP;
  -- The owner's alone: thoughts, cases, answers and what the agents were taught.
  FOREACH t IN ARRAY ARRAY['founder_thoughts','founder_thought_parts','founder_cases','founder_approvals','founder_memory'] LOOP
    EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING ((SELECT public.founder_side()) = ''owner'') WITH CHECK ((SELECT public.founder_side()) = ''owner'')', t || '_owner', t);
  END LOOP;
END $$;
GRANT SELECT ON public.founder_agents, public.founder_log, public.founder_thoughts, public.founder_thought_parts, public.founder_shared_messages, public.founder_shared_files, public.founder_cases, public.founder_approvals, public.founder_memory, public.campaign_plans, public.campaign_pieces, public.campaign_piece_versions TO authenticated;
GRANT INSERT ON public.founder_thoughts, public.founder_thought_parts, public.founder_memory, public.campaign_plans, public.campaign_pieces TO authenticated;
GRANT UPDATE ON public.founder_thought_parts, public.founder_memory, public.campaign_plans, public.campaign_pieces TO authenticated;
GRANT INSERT (item_id, words) ON public.founder_shared_messages TO authenticated;
GRANT UPDATE (seen_at) ON public.founder_shared_messages TO authenticated;
GRANT INSERT (item_id, name, path, bytes) ON public.founder_shared_files TO authenticated;
CREATE POLICY founder_agents_read ON public.founder_agents FOR SELECT TO authenticated USING ((SELECT public.founder_side()) = 'owner' OR ((SELECT public.founder_side()) = 'assistant' AND NOT owner_only));
CREATE POLICY founder_log_read ON public.founder_log FOR SELECT TO authenticated USING ((SELECT public.founder_side()) = 'owner');
CREATE POLICY founder_shared_messages_read ON public.founder_shared_messages FOR SELECT TO authenticated USING (public.founder_can_open(item_id));
CREATE POLICY founder_shared_messages_add ON public.founder_shared_messages FOR INSERT TO authenticated WITH CHECK (public.founder_can_open(item_id));
CREATE POLICY founder_shared_messages_seen ON public.founder_shared_messages FOR UPDATE TO authenticated USING (public.founder_can_open(item_id) AND side <> (SELECT public.founder_side())) WITH CHECK (public.founder_can_open(item_id));
CREATE POLICY founder_shared_files_read ON public.founder_shared_files FOR SELECT TO authenticated USING (public.founder_can_open(item_id));
CREATE POLICY founder_shared_files_note ON public.founder_shared_files FOR INSERT TO authenticated WITH CHECK (public.founder_can_open(item_id) AND public.founder_file_item(path) = item_id);
-- The club's campaigns are open to both sides; Storm Durant is the owner's.
CREATE FUNCTION public.campaign_can_open(p_plan uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.campaign_plans WHERE id = p_plan AND (public.founder_side() = 'owner' OR (public.founder_side() = 'assistant' AND brand = 'club')))
$$;
CREATE POLICY campaign_plans_open ON public.campaign_plans FOR ALL TO authenticated
  USING ((SELECT public.founder_side()) = 'owner' OR ((SELECT public.founder_side()) = 'assistant' AND brand = 'club'))
  WITH CHECK ((SELECT public.founder_side()) = 'owner' OR ((SELECT public.founder_side()) = 'assistant' AND brand = 'club'));
CREATE POLICY campaign_pieces_open ON public.campaign_pieces FOR ALL TO authenticated USING (public.campaign_can_open(plan_id)) WITH CHECK (public.campaign_can_open(plan_id));
CREATE POLICY campaign_piece_versions_read ON public.campaign_piece_versions FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.campaign_pieces p WHERE p.id = piece_id));

ALTER PUBLICATION supabase_realtime ADD TABLE public.founder_shared_messages;
