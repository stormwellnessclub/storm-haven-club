-- The assistant's own account: a private invitation, permissions the owner sets, suspend and remove, and "View as Assistant".
-- The assistant is NOT staff. Their access lives only here, so it can never open another part of the club's site.

/* ------------------------------------------------------------ who they are */
ALTER TABLE public.founder_access
  ADD COLUMN status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended')),
  ADD COLUMN name text CHECK (length(name) <= 120),
  ADD COLUMN email text CHECK (length(email) <= 255),
  ADD COLUMN joined_at timestamptz,
  ADD COLUMN last_seen_at timestamptz;

CREATE TABLE public.founder_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
  email text NOT NULL CHECK (email = lower(btrim(email)) AND length(email) <= 255 AND email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  token_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '7 days',
  delivery text NOT NULL DEFAULT 'sending' CHECK (delivery IN ('sending','sent','failed')),
  opened_at timestamptz,
  accepted_at timestamptz,
  accepted_by uuid,
  revoked_at timestamptz
);
-- One open invitation at a time.
CREATE UNIQUE INDEX founder_invites_one_open ON public.founder_invites ((true)) WHERE accepted_at IS NULL AND revoked_at IS NULL;

/* ------------------------------------------------------------ what they may do: none, view, or work */
CREATE TABLE public.founder_permissions (
  module text PRIMARY KEY CHECK (module IN ('tasks','shared','calendar','events','messages','marketing','agents')),
  level text NOT NULL CHECK (level IN ('none','view','work')),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.founder_permissions (module, level) VALUES
  ('tasks','work'), ('shared','work'), ('calendar','view'), ('events','work'), ('messages','work'), ('marketing','work'), ('agents','work');

ALTER TABLE public.founder_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.founder_permissions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.founder_invites, public.founder_permissions FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.founder_invites, public.founder_permissions TO service_role;
-- A person may read only their own access row, so an open page hears about a suspension at once.
GRANT SELECT (user_id, side, status) ON public.founder_access TO authenticated;
CREATE POLICY founder_access_own ON public.founder_access FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
ALTER PUBLICATION supabase_realtime ADD TABLE public.founder_access;

/* ------------------------------------------------------------ the owner looking through the assistant's eyes */
-- The page sends a header. It can only ever turn the owner INTO the assistant's side, so it can take access away but never add any.
CREATE FUNCTION public.founder_viewing() RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  RETURN coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-founder-view', '') = 'assistant'
    AND EXISTS (SELECT 1 FROM public.founder_access WHERE user_id = auth.uid() AND side = 'owner');
END $$;

CREATE OR REPLACE FUNCTION public.founder_side() RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN a.side = 'owner' AND public.founder_viewing() THEN 'assistant' ELSE a.side END FROM public.founder_access a
  WHERE a.user_id = auth.uid() AND a.status = 'active'
    AND (a.side = 'assistant' OR public.has_any_role(a.user_id, ARRAY['super_admin']::public.app_role[]))
$$;

-- The owner may do everything. The assistant needs the module, and a preview can look but never change anything.
CREATE FUNCTION public.founder_can(p_module text, p_level text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE public.founder_side() WHEN 'owner' THEN true
    WHEN 'assistant' THEN (p_level = 'view' OR NOT public.founder_viewing())
      AND EXISTS (SELECT 1 FROM public.founder_permissions WHERE module = p_module AND (level = 'work' OR (p_level = 'view' AND level = 'view')))
    ELSE false END
$$;
CREATE FUNCTION public.founder_module(p_kind text, p_assigned text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE p_kind WHEN 'event' THEN 'events' WHEN 'note' THEN 'messages' ELSE CASE p_assigned WHEN 'owner' THEN 'shared' ELSE 'tasks' END END
$$;

DROP POLICY founder_shared_assistant ON public.founder_shared_items;
CREATE POLICY founder_shared_assistant_read ON public.founder_shared_items FOR SELECT TO authenticated
  USING ((SELECT public.founder_side()) = 'assistant' AND revoked_at IS NULL AND public.founder_can(public.founder_module(kind, assigned), 'view'));
CREATE POLICY founder_shared_assistant_add ON public.founder_shared_items FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.founder_side()) = 'assistant' AND revoked_at IS NULL AND public.founder_can(public.founder_module(kind, assigned), 'work'));
CREATE POLICY founder_shared_assistant_change ON public.founder_shared_items FOR UPDATE TO authenticated
  USING ((SELECT public.founder_side()) = 'assistant' AND revoked_at IS NULL AND public.founder_can(public.founder_module(kind, assigned), 'work'))
  WITH CHECK ((SELECT public.founder_side()) = 'assistant' AND revoked_at IS NULL AND public.founder_can(public.founder_module(kind, assigned), 'work'));

CREATE OR REPLACE FUNCTION public.founder_can_open(p_item uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE public.founder_side() WHEN 'owner' THEN EXISTS (SELECT 1 FROM public.founder_shared_items WHERE id = p_item)
    WHEN 'assistant' THEN public.founder_can('messages', 'view') AND EXISTS (SELECT 1 FROM public.founder_shared_items
      WHERE id = p_item AND revoked_at IS NULL AND removed_at IS NULL AND public.founder_can(public.founder_module(kind, assigned), 'view')) ELSE false END
$$;
-- Extra locks on top of the rules already there: both must agree.
CREATE POLICY founder_messages_may_add ON public.founder_shared_messages AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.founder_can('messages', 'work'));
CREATE POLICY founder_messages_may_mark ON public.founder_shared_messages AS RESTRICTIVE FOR UPDATE TO authenticated USING (NOT public.founder_viewing());
CREATE POLICY founder_files_may_add ON public.founder_shared_files AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.founder_can('messages', 'work'));
CREATE POLICY founder_shared_files_may_add ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (bucket_id <> 'founder-shared' OR public.founder_can('messages', 'work'));

CREATE OR REPLACE FUNCTION public.campaign_can_open(p_plan uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.campaign_plans WHERE id = p_plan AND (public.founder_side() = 'owner' OR (public.founder_side() = 'assistant' AND brand = 'club' AND public.founder_can('marketing', 'view'))))
$$;
CREATE POLICY campaign_plans_may_read ON public.campaign_plans AS RESTRICTIVE FOR SELECT TO authenticated USING (public.founder_can('marketing', 'view'));
CREATE POLICY campaign_plans_may_add ON public.campaign_plans AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.founder_can('marketing', 'work'));
CREATE POLICY campaign_plans_may_change ON public.campaign_plans AS RESTRICTIVE FOR UPDATE TO authenticated USING (public.founder_can('marketing', 'work'));
CREATE POLICY campaign_pieces_may_add ON public.campaign_pieces AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.founder_can('marketing', 'work'));
CREATE POLICY campaign_pieces_may_change ON public.campaign_pieces AS RESTRICTIVE FOR UPDATE TO authenticated USING (public.founder_can('marketing', 'work'));

-- AI agents follow the same permissions: asking needs "agents", and looking something up needs the module it belongs to.
CREATE FUNCTION public.founder_runs_allowed() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.founder_side() = 'assistant' AND NOT public.founder_can('agents', 'work') THEN RAISE EXCEPTION 'The owner has not opened the agents to you'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER founder_runs_allowed BEFORE INSERT ON public.founder_agent_runs FOR EACH ROW EXECUTE FUNCTION public.founder_runs_allowed();
CREATE POLICY founder_runs_may_read ON public.founder_agent_runs AS RESTRICTIVE FOR SELECT TO authenticated USING (public.founder_can('agents', 'view'));
CREATE POLICY founder_runs_may_change ON public.founder_agent_runs AS RESTRICTIVE FOR UPDATE TO authenticated USING (public.founder_can('agents', 'work'));
ALTER FUNCTION public.founder_look(text, text) RENAME TO _founder_look_impl;
CREATE FUNCTION public.founder_look(p_agent text, p_source text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.founder_side() = 'assistant' AND NOT (public.founder_can('agents', 'work') AND public.founder_can(CASE p_source WHEN 'events' THEN 'events' ELSE 'calendar' END, 'view')) THEN
    RAISE EXCEPTION 'The owner has not opened that to you'; END IF;
  RETURN public._founder_look_impl(p_agent, p_source);
END $$;

/* ------------------------------------------------------------ the club's own days, from one safe place */
-- Same answer for the assistant and for the owner's preview. No names of guests, no money, and private events say only that one is on.
CREATE FUNCTION public.founder_club_days(p_from date, p_to date) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_events boolean := public.founder_can('events', 'view'); v_calendar boolean := public.founder_can('calendar', 'view');
BEGIN
  IF public.founder_side() IS NULL THEN RAISE EXCEPTION 'Dashboard access required'; END IF;
  IF p_to - p_from > 120 THEN RAISE EXCEPTION 'Choose a shorter stretch of days'; END IF;
  RETURN jsonb_build_object(
    'events', CASE WHEN v_events OR v_calendar THEN coalesce((SELECT jsonb_agg(jsonb_build_object('id', e.id, 'slug', e.slug, 'title', e.title, 'starts_at', e.starts_at, 'minutes', e.duration_minutes, 'venue', e.venue, 'round_key', e.round_key) ORDER BY e.starts_at)
      FROM public.events e WHERE (e.starts_at AT TIME ZONE 'America/Detroit')::date BETWEEN p_from AND p_to AND e.status::text !~* 'draft|cancel|archiv'), '[]') ELSE '[]' END,
    'private', CASE WHEN v_events THEN coalesce((SELECT jsonb_agg(jsonb_build_object('id', x.id, 'day', x.event_date, 'start', x.start_time) ORDER BY x.event_date)
      FROM public.private_events x WHERE x.event_date BETWEEN p_from AND p_to AND x.stage::text !~* 'draft|cancel|archiv|lost|declin'), '[]') ELSE '[]' END);
END $$;

-- Closed: this used to give the assistant the exact start and length of every private commitment.
CREATE OR REPLACE FUNCTION public.founder_owner_busy(p_from date, p_to date) RETURNS TABLE (item_date date, start_time time, minutes integer) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.founder_side() IS NULL THEN RAISE EXCEPTION 'Dashboard access required'; END IF;
  RETURN;
END $$;

/* ------------------------------------------------------------ status, for the page */
CREATE OR REPLACE FUNCTION public.founder_status() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'side', public.founder_side(),
    'can_claim', public.has_any_role(auth.uid(), ARRAY['super_admin']::public.app_role[]) AND NOT EXISTS (SELECT 1 FROM public.founder_access WHERE side = 'owner'),
    'assistant_set', public.founder_side() IS NOT NULL AND EXISTS (SELECT 1 FROM public.founder_access WHERE side = 'assistant'),
    'suspended', EXISTS (SELECT 1 FROM public.founder_access WHERE user_id = auth.uid() AND side = 'assistant' AND status = 'suspended'),
    'viewing', public.founder_viewing(),
    'name', CASE WHEN public.founder_side() = 'assistant' THEN (SELECT name FROM public.founder_access WHERE side = 'assistant') END,
    'can', CASE WHEN public.founder_side() = 'assistant' THEN (SELECT jsonb_object_agg(module, level) FROM public.founder_permissions) END)
$$;
CREATE FUNCTION public.founder_seen() RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.founder_access SET last_seen_at = now() WHERE user_id = auth.uid() AND side = 'assistant' AND status = 'active'
$$;

/* ------------------------------------------------------------ Team Access: the owner only */
CREATE FUNCTION public._founder_owner_only() RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN IF public.founder_side() IS DISTINCT FROM 'owner' THEN RAISE EXCEPTION 'Owner access required'; END IF; END $$;

CREATE FUNCTION public.founder_team() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public._founder_owner_only();
  RETURN jsonb_build_object(
    'assistant', (SELECT jsonb_build_object('name', coalesce(a.name, nullif(btrim(concat_ws(' ', p.first_name, p.last_name)), '')), 'email', coalesce(a.email, u.email), 'status', a.status, 'joined_at', coalesce(a.joined_at, a.created_at),
        'last_login', u.last_sign_in_at, 'last_seen', a.last_seen_at, 'staff_roles', coalesce((SELECT jsonb_agg(r.role::text ORDER BY r.role::text) FROM public.user_roles r WHERE r.user_id = a.user_id), '[]'))
      FROM public.founder_access a LEFT JOIN auth.users u ON u.id = a.user_id LEFT JOIN public.profiles p ON p.user_id = a.user_id WHERE a.side = 'assistant' LIMIT 1),
    'invite', (SELECT jsonb_build_object('id', id, 'name', name, 'email', email, 'created_at', created_at, 'expires_at', expires_at, 'expired', expires_at <= now(), 'delivery', delivery, 'opened_at', opened_at)
      FROM public.founder_invites WHERE accepted_at IS NULL AND revoked_at IS NULL),
    'permissions', (SELECT jsonb_object_agg(module, level) FROM public.founder_permissions),
    'history', coalesce((SELECT jsonb_agg(jsonb_build_object('at', at, 'what', what) ORDER BY at DESC) FROM (SELECT at, what FROM public.founder_log WHERE about = 'team' ORDER BY at DESC LIMIT 20) l), '[]'));
END $$;

CREATE FUNCTION public._founder_team_log(p_what text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.founder_log (side, about, about_id, what) VALUES ('owner', 'team', 'assistant', p_what)
$$;

CREATE FUNCTION public.founder_set_permission(p_module text, p_level text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public._founder_owner_only();
  UPDATE public.founder_permissions SET level = p_level, updated_at = now() WHERE module = p_module;
  IF NOT FOUND THEN RAISE EXCEPTION 'That can never be opened to the assistant'; END IF;
  PERFORM public._founder_team_log(format('%s set to %s', p_module, p_level));
END $$;

CREATE FUNCTION public.founder_set_assistant_status(p_status text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public._founder_owner_only();
  IF p_status = 'removed' THEN DELETE FROM public.founder_access WHERE side = 'assistant';
  ELSE UPDATE public.founder_access SET status = p_status WHERE side = 'assistant'; END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'There is no assistant to change'; END IF;
  PERFORM public._founder_team_log(CASE p_status WHEN 'active' THEN 'access given back' WHEN 'suspended' THEN 'access suspended' ELSE 'access removed' END);
END $$;

-- Picking someone from the staff list is retired: a staff login can open club money elsewhere. Null still removes access.
CREATE OR REPLACE FUNCTION public.founder_set_assistant(p_user uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public._founder_owner_only();
  IF p_user IS NOT NULL THEN RAISE EXCEPTION 'Invite your assistant from Team Access instead'; END IF;
  DELETE FROM public.founder_access WHERE side = 'assistant';
END $$;

/* ------------------------------------------------------------ the invitation. Only a fingerprint of the link is stored, never the link */
CREATE FUNCTION public.founder_invite_create(p_name text, p_email text, p_hash text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_email text := lower(btrim(p_email)); v_id uuid;
BEGIN
  PERFORM public._founder_owner_only();
  IF p_hash !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'That invitation could not be made'; END IF;
  IF EXISTS (SELECT 1 FROM public.founder_access WHERE side = 'assistant') THEN RAISE EXCEPTION 'You already have an assistant. Remove their access before inviting someone new'; END IF;
  IF EXISTS (SELECT 1 FROM auth.users u WHERE lower(u.email) = v_email AND u.id = auth.uid()) THEN RAISE EXCEPTION 'Choose someone other than yourself'; END IF;
  IF EXISTS (SELECT 1 FROM auth.users u JOIN public.user_roles r ON r.user_id = u.id WHERE lower(u.email) = v_email) THEN
    RAISE EXCEPTION 'That email has a staff login, which can open club money in other places. Use a different email for the assistant account'; END IF;
  -- A new invitation, or sending again, ends the link before it.
  UPDATE public.founder_invites SET revoked_at = now() WHERE accepted_at IS NULL AND revoked_at IS NULL;
  INSERT INTO public.founder_invites (name, email, token_hash) VALUES (btrim(p_name), v_email, p_hash) RETURNING id INTO v_id;
  PERFORM public._founder_team_log('invitation made');
  RETURN v_id;
END $$;
CREATE FUNCTION public.founder_invite_revoke() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public._founder_owner_only();
  UPDATE public.founder_invites SET revoked_at = now() WHERE accepted_at IS NULL AND revoked_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'There is no open invitation'; END IF;
  PERFORM public._founder_team_log('invitation cancelled');
END $$;

-- The next two are for the server function only.
CREATE FUNCTION public.founder_invite_open(p_hash text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v public.founder_invites;
BEGIN
  UPDATE public.founder_invites SET opened_at = coalesce(opened_at, now()) WHERE token_hash = p_hash AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at > now() RETURNING * INTO v;
  IF v.id IS NULL THEN RETURN NULL; END IF;
  RETURN jsonb_build_object('name', v.name, 'email', v.email, 'has_account', EXISTS (SELECT 1 FROM auth.users WHERE lower(email) = v.email));
END $$;
CREATE FUNCTION public.founder_invite_accept(p_hash text, p_user uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v public.founder_invites;
BEGIN
  SELECT * INTO v FROM public.founder_invites WHERE token_hash = p_hash FOR UPDATE;
  IF v.id IS NULL OR v.accepted_at IS NOT NULL OR v.revoked_at IS NOT NULL OR v.expires_at <= now() THEN RAISE EXCEPTION 'This invitation is no longer open'; END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user AND lower(email) = v.email) THEN RAISE EXCEPTION 'This invitation was sent to a different email'; END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = p_user) THEN RAISE EXCEPTION 'A staff login can''t be used here'; END IF;
  IF EXISTS (SELECT 1 FROM public.founder_access WHERE side = 'assistant' OR user_id = p_user) THEN RAISE EXCEPTION 'This office already has an assistant'; END IF;
  INSERT INTO public.founder_access (user_id, side, name, email, joined_at) VALUES (p_user, 'assistant', v.name, v.email, now());
  UPDATE public.founder_invites SET accepted_at = now(), accepted_by = p_user WHERE id = v.id;
  INSERT INTO public.founder_log (side, about, about_id, what) VALUES ('assistant', 'team', 'assistant', 'invitation accepted');
END $$;

DO $$
DECLARE f regprocedure;
BEGIN
  FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public'
      AND p.proname IN ('founder_viewing','founder_can','founder_module','founder_runs_allowed','_founder_look_impl','founder_look','founder_club_days','founder_seen','_founder_owner_only','founder_team','_founder_team_log','founder_set_permission','founder_set_assistant_status','founder_invite_create','founder_invite_revoke','founder_invite_open','founder_invite_accept') LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f);
  END LOOP;
END $$;
GRANT EXECUTE ON FUNCTION public.founder_viewing(), public.founder_can(text,text), public.founder_module(text,text), public.founder_look(text,text), public.founder_club_days(date,date), public.founder_seen(),
  public.founder_team(), public.founder_set_permission(text,text), public.founder_set_assistant_status(text), public.founder_invite_create(text,text,text), public.founder_invite_revoke() TO authenticated;
