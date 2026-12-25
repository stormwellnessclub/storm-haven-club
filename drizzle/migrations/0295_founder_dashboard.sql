-- Founder dashboard: an owner-only area and a second area shared with one named assistant.
-- Access is by linked user id in founder_access, never by role alone or by email.
CREATE TABLE public.founder_access (
  user_id uuid PRIMARY KEY,
  side text NOT NULL UNIQUE CHECK (side IN ('owner','assistant')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.founder_private_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL DEFAULT 'task' CHECK (kind IN ('task','brand_launch','brand_idea','brand_rhythm','brand_target','brand_roadmap')),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 300),
  note text CHECK (length(note) <= 8000),
  topic text CHECK (length(topic) <= 120),
  item_date date,
  start_time time,
  minutes integer CHECK (minutes BETWEEN 5 AND 720),
  weekday integer CHECK (weekday BETWEEN 0 AND 6),
  stage text NOT NULL DEFAULT 'idea' CHECK (stage IN ('idea','picked','filmed','posted')),
  goal integer CHECK (goal BETWEEN 1 AND 100000),
  progress integer NOT NULL DEFAULT 0 CHECK (progress >= 0),
  sort_order integer NOT NULL DEFAULT 0,
  done_at timestamptz,
  removed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX founder_private_items_open_idx ON public.founder_private_items (kind, item_date) WHERE removed_at IS NULL;

CREATE TABLE public.founder_shared_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL DEFAULT 'task' CHECK (kind IN ('task','event','note')),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 300),
  note text CHECK (length(note) <= 8000),
  event_key text CHECK (length(event_key) <= 80),
  template_key text CHECK (length(template_key) <= 60),
  item_date date,
  start_time time,
  minutes integer CHECK (minutes BETWEEN 5 AND 720),
  assigned text NOT NULL DEFAULT 'assistant' CHECK (assigned IN ('owner','assistant')),
  urgent boolean NOT NULL DEFAULT false,
  done_at timestamptz,
  done_by text,
  created_by text,
  removed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_key, template_key)
);
CREATE INDEX founder_shared_items_open_idx ON public.founder_shared_items (kind, item_date) WHERE removed_at IS NULL;

CREATE TABLE public.founder_settings (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  payday_offset_days integer CHECK (payday_offset_days BETWEEN 1 AND 21),
  brand_start date,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.founder_settings (singleton) VALUES (true);

-- 'owner', 'assistant' or null. Losing the staff role ends access at once.
CREATE FUNCTION public.founder_side() RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT a.side FROM public.founder_access a
  WHERE a.user_id = auth.uid()
    AND CASE a.side
      WHEN 'owner' THEN public.has_any_role(a.user_id, ARRAY['super_admin']::public.app_role[])
      ELSE EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = a.user_id)
    END
$$;

CREATE FUNCTION public.founder_status() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'side', public.founder_side(),
    'can_claim', public.has_any_role(auth.uid(), ARRAY['super_admin']::public.app_role[])
      AND NOT EXISTS (SELECT 1 FROM public.founder_access WHERE side = 'owner'),
    'assistant_set', public.founder_side() IS NOT NULL
      AND EXISTS (SELECT 1 FROM public.founder_access WHERE side = 'assistant'))
$$;

CREATE FUNCTION public.founder_claim_owner() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_any_role(auth.uid(), ARRAY['super_admin']::public.app_role[]) THEN
    RAISE EXCEPTION 'Only the club owner''s login can set this up';
  END IF;
  INSERT INTO public.founder_access (user_id, side) VALUES (auth.uid(), 'owner') ON CONFLICT DO NOTHING;
  IF public.founder_side() IS DISTINCT FROM 'owner' THEN RAISE EXCEPTION 'This dashboard already has an owner'; END IF;
END $$;

CREATE FUNCTION public.founder_staff_options() RETURNS TABLE (user_id uuid, name text, is_assistant boolean) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.founder_side() IS DISTINCT FROM 'owner' THEN RAISE EXCEPTION 'Owner access required'; END IF;
  RETURN QUERY
    SELECT p.user_id, btrim(concat_ws(' ', p.first_name, p.last_name)),
      EXISTS (SELECT 1 FROM public.founder_access a WHERE a.user_id = p.user_id AND a.side = 'assistant')
    FROM public.profiles p
    WHERE p.merged_into_user_id IS NULL AND p.user_id <> auth.uid()
      AND EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p.user_id)
    ORDER BY 2, 1;
END $$;

-- Null removes the assistant. Their past work stays on the shared lists.
CREATE FUNCTION public.founder_set_assistant(p_user uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.founder_side() IS DISTINCT FROM 'owner' THEN RAISE EXCEPTION 'Owner access required'; END IF;
  IF p_user = auth.uid() THEN RAISE EXCEPTION 'Choose someone other than yourself'; END IF;
  IF p_user IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p_user) THEN
    RAISE EXCEPTION 'That person needs a staff login first';
  END IF;
  DELETE FROM public.founder_access WHERE side = 'assistant';
  IF p_user IS NOT NULL THEN INSERT INTO public.founder_access (user_id, side) VALUES (p_user, 'assistant'); END IF;
END $$;

-- Moves one private item to the shared side in a single step, with only the words the owner chose to share.
CREATE FUNCTION public.founder_hand_off(p_item uuid, p_title text, p_note text, p_date date, p_urgent boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_id uuid;
BEGIN
  IF public.founder_side() IS DISTINCT FROM 'owner' THEN RAISE EXCEPTION 'Owner access required'; END IF;
  UPDATE public.founder_private_items SET removed_at = now() WHERE id = p_item AND removed_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'That item was already moved or removed'; END IF;
  INSERT INTO public.founder_shared_items (title, note, item_date, assigned, urgent)
  VALUES (btrim(p_title), nullif(btrim(p_note), ''), p_date, 'assistant', coalesce(p_urgent, false)) RETURNING id INTO v_id;
  RETURN v_id;
END $$;

-- The assistant sees when the owner is busy, never why.
CREATE FUNCTION public.founder_owner_busy(p_from date, p_to date) RETURNS TABLE (item_date date, start_time time, minutes integer) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.founder_side() IS NULL THEN RAISE EXCEPTION 'Dashboard access required'; END IF;
  RETURN QUERY SELECT i.item_date, i.start_time, coalesce(i.minutes, 30) FROM public.founder_private_items i
    WHERE i.removed_at IS NULL AND i.done_at IS NULL AND i.start_time IS NOT NULL AND i.item_date BETWEEN p_from AND p_to
    ORDER BY 1, 2;
END $$;

CREATE FUNCTION public.founder_touch() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END $$;
CREATE FUNCTION public.founder_shared_stamp() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.updated_at := now();
  IF TG_OP = 'INSERT' THEN NEW.created_by := public.founder_side(); ELSE NEW.created_by := OLD.created_by; END IF;
  IF NEW.done_at IS NULL THEN NEW.done_by := NULL;
  ELSIF TG_OP = 'INSERT' OR OLD.done_at IS NULL THEN NEW.done_at := now(); NEW.done_by := public.founder_side();
  ELSE NEW.done_by := OLD.done_by; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER founder_private_items_touch BEFORE UPDATE ON public.founder_private_items FOR EACH ROW EXECUTE FUNCTION public.founder_touch();
CREATE TRIGGER founder_settings_touch BEFORE UPDATE ON public.founder_settings FOR EACH ROW EXECUTE FUNCTION public.founder_touch();
CREATE TRIGGER founder_shared_items_stamp BEFORE INSERT OR UPDATE ON public.founder_shared_items FOR EACH ROW EXECUTE FUNCTION public.founder_shared_stamp();

ALTER TABLE public.founder_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.founder_private_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.founder_shared_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.founder_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.founder_access, public.founder_private_items, public.founder_shared_items, public.founder_settings FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.founder_access, public.founder_private_items, public.founder_shared_items, public.founder_settings TO service_role;
GRANT SELECT, INSERT, UPDATE ON public.founder_private_items, public.founder_shared_items TO authenticated;
GRANT SELECT, UPDATE ON public.founder_settings TO authenticated;
CREATE POLICY founder_private_owner ON public.founder_private_items FOR ALL TO authenticated
  USING ((SELECT public.founder_side()) = 'owner') WITH CHECK ((SELECT public.founder_side()) = 'owner');
CREATE POLICY founder_settings_owner ON public.founder_settings FOR ALL TO authenticated
  USING ((SELECT public.founder_side()) = 'owner') WITH CHECK ((SELECT public.founder_side()) = 'owner');
CREATE POLICY founder_shared_both ON public.founder_shared_items FOR ALL TO authenticated
  USING ((SELECT public.founder_side()) IS NOT NULL) WITH CHECK ((SELECT public.founder_side()) IS NOT NULL);

REVOKE ALL ON FUNCTION public.founder_side(), public.founder_status(), public.founder_claim_owner(), public.founder_staff_options(), public.founder_set_assistant(uuid), public.founder_hand_off(uuid,text,text,date,boolean), public.founder_owner_busy(date,date), public.founder_touch(), public.founder_shared_stamp() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.founder_side(), public.founder_status(), public.founder_claim_owner(), public.founder_staff_options(), public.founder_set_assistant(uuid), public.founder_hand_off(uuid,text,text,date,boolean), public.founder_owner_busy(date,date) TO authenticated, service_role;

ALTER PUBLICATION supabase_realtime ADD TABLE public.founder_private_items;
ALTER PUBLICATION supabase_realtime ADD TABLE public.founder_shared_items;
