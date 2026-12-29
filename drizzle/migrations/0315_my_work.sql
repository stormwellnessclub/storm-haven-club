-- My Work: repeating tasks, who else a task is waiting on, and "Offer to take over".
ALTER TABLE public.founder_shared_items
  ADD COLUMN repeat text CHECK (repeat IN ('daily','weekdays','weekly','monthly')),
  ADD COLUMN repeat_from date,
  ADD COLUMN repeat_day integer CHECK (repeat_day BETWEEN 1 AND 31),
  ADD COLUMN repeat_by text,
  ADD COLUMN repeat_of uuid UNIQUE REFERENCES public.founder_shared_items(id) ON DELETE SET NULL,
  ADD COLUMN waiting_on text CHECK (length(btrim(waiting_on)) BETWEEN 1 AND 120),
  ADD COLUMN offer text CHECK (offer IN ('open','yes','no')),
  ADD COLUMN offer_words text CHECK (length(offer_words) <= 2000),
  ADD COLUMN offer_reply text CHECK (length(offer_reply) <= 2000),
  ADD COLUMN offer_at timestamptz;

-- The next day in the pattern after a given day. A monthly 31st falls on the last day of a shorter month, then goes back to the 31st.
CREATE FUNCTION public.founder_next_day(p_repeat text, p_from date, p_day integer, p_after date) RETURNS date LANGUAGE plpgsql IMMUTABLE SET search_path = public AS $$
DECLARE d date; m date;
BEGIN
  IF p_repeat = 'daily' THEN RETURN p_after + 1; END IF;
  IF p_repeat = 'weekdays' THEN d := p_after + 1; WHILE extract(isodow FROM d) > 5 LOOP d := d + 1; END LOOP; RETURN d; END IF;
  IF p_repeat = 'weekly' THEN RETURN p_from + 7 * (greatest(p_after - p_from, 0) / 7 + 1); END IF;
  m := date_trunc('month', p_after)::date;
  LOOP
    d := m + least(p_day, extract(day FROM m + interval '1 month' - interval '1 day')::int) - 1;
    IF d > p_after THEN RETURN d; END IF;
    m := (m + interval '1 month')::date;
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.founder_shared_stamp() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_side text := public.founder_side(); v_was text;
BEGIN
  NEW.updated_at := now();
  IF NEW.repeat IS NOT NULL AND (NEW.kind <> 'task' OR NEW.item_date IS NULL) THEN RAISE EXCEPTION 'Pick a day first, or stop it repeating'; END IF;
  IF TG_OP = 'INSERT' THEN
    -- The next round of repeating work is written by the database itself, on the terms the last one had.
    IF NEW.repeat_of IS NOT NULL AND pg_trigger_depth() > 1 THEN RETURN NEW; END IF;
    NEW.repeat_of := NULL; NEW.offer := NULL; NEW.offer_words := NULL; NEW.offer_reply := NULL; NEW.offer_at := NULL;
    NEW.repeat_from := CASE WHEN NEW.repeat IS NOT NULL THEN NEW.item_date END; NEW.repeat_day := extract(day FROM NEW.repeat_from); NEW.repeat_by := CASE WHEN NEW.repeat IS NOT NULL THEN v_side END;
    NEW.created_by := v_side; NEW.revoked_at := NULL;
    IF v_side = 'assistant' THEN NEW.access := 'own'; NEW.needs_review := false; NEW.case_id := NULL; END IF;
    IF NEW.done_at IS NULL THEN NEW.done_by := NULL; ELSE NEW.done_at := now(); NEW.done_by := v_side; NEW.stage := 'done'; END IF;
    RETURN NEW;
  END IF;
  NEW.created_by := OLD.created_by; v_was := OLD.stage; NEW.repeat_of := OLD.repeat_of;
  IF v_side = 'assistant' THEN
    -- What was shared, and on what terms, is the owner's to change.
    IF (NEW.access, NEW.needs_review, NEW.case_id, NEW.revoked_at) IS DISTINCT FROM (OLD.access, OLD.needs_review, OLD.case_id, OLD.revoked_at) THEN RAISE EXCEPTION 'Only the owner can change what is shared'; END IF;
    IF OLD.access <> 'own' AND (NEW.title, NEW.note, NEW.item_date, NEW.start_time, NEW.minutes, NEW.assigned, NEW.urgent, NEW.done_at, NEW.removed_at, NEW.stage, NEW.steps, NEW.follow_up_at, NEW.repeat, NEW.repeat_from, NEW.waiting_on, NEW.offer, NEW.offer_words)
       IS DISTINCT FROM (OLD.title, OLD.note, OLD.item_date, OLD.start_time, OLD.minutes, OLD.assigned, OLD.urgent, OLD.done_at, OLD.removed_at, OLD.stage, OLD.steps, OLD.follow_up_at, OLD.repeat, OLD.repeat_from, OLD.waiting_on, OLD.offer, OLD.offer_words) THEN
      RAISE EXCEPTION 'This one was shared for a reply only'; END IF;
    IF OLD.repeat_by = 'owner' AND (NEW.repeat, NEW.repeat_from) IS DISTINCT FROM (OLD.repeat, OLD.repeat_from) THEN RAISE EXCEPTION 'Only the owner can change how this repeats'; END IF;
    -- Taking something over is always the owner's yes, never a change of name.
    IF OLD.assigned = 'owner' AND NEW.assigned = 'assistant' THEN RAISE EXCEPTION 'Offer to take this over instead'; END IF;
    IF NEW.offer_reply IS DISTINCT FROM OLD.offer_reply AND NEW.offer IS NOT DISTINCT FROM OLD.offer THEN RAISE EXCEPTION 'Only the owner can answer'; END IF;
    IF NEW.offer IS DISTINCT FROM OLD.offer THEN
      IF NEW.offer = 'open' THEN
        IF OLD.kind <> 'task' OR OLD.assigned <> 'owner' OR OLD.done_at IS NOT NULL OR OLD.offer = 'yes' THEN RAISE EXCEPTION 'This one can''t be taken over'; END IF;
        NEW.offer_reply := NULL;
      ELSIF NEW.offer IS NOT NULL OR OLD.offer <> 'open' THEN RAISE EXCEPTION 'Only the owner can answer';
      ELSE NEW.offer_words := NULL; NEW.offer_reply := NULL; END IF;
    ELSIF NEW.offer_words IS DISTINCT FROM OLD.offer_words AND OLD.offer IS DISTINCT FROM 'open' THEN RAISE EXCEPTION 'That offer was already answered'; END IF;
    IF OLD.created_by = 'owner' AND NEW.removed_at IS DISTINCT FROM OLD.removed_at THEN RAISE EXCEPTION 'Only the owner can remove this'; END IF;
    IF NEW.stage IS DISTINCT FROM OLD.stage AND NEW.stage NOT IN ('accepted','working','blocked','review','done') THEN RAISE EXCEPTION 'Only the owner can do that'; END IF;
    -- Finished work the owner asked to see goes back to them first.
    IF OLD.needs_review AND OLD.done_at IS NULL AND (NEW.done_at IS NOT NULL OR NEW.stage = 'done') THEN NEW.done_at := NULL; NEW.stage := 'review'; END IF;
  ELSIF NEW.offer IS DISTINCT FROM OLD.offer THEN
    IF NEW.offer IN ('yes','no') AND OLD.offer IS DISTINCT FROM 'open' THEN RAISE EXCEPTION 'That offer was withdrawn or already answered'; END IF;
    IF NEW.offer = 'open' AND OLD.offer IS NULL THEN RAISE EXCEPTION 'Only your assistant can offer'; END IF;
    IF NEW.offer = 'yes' THEN NEW.assigned := 'assistant'; NEW.stage := 'accepted'; END IF;
  END IF;
  IF NEW.offer IS DISTINCT FROM OLD.offer THEN
    NEW.offer_at := CASE WHEN NEW.offer = 'open' THEN now() WHEN NEW.offer IS NULL THEN NULL ELSE OLD.offer_at END;
    INSERT INTO public.founder_log (side, about, about_id, what) VALUES (v_side, 'shared', NEW.id::text, CASE NEW.offer WHEN 'open' THEN 'offered to take over' WHEN 'yes' THEN 'offer accepted' WHEN 'no' THEN 'offer declined' ELSE 'offer withdrawn' END);
  END IF;
  -- Choosing a repeat starts it from the day it is due. Moving one round to another day leaves the pattern alone.
  IF NEW.repeat IS NULL THEN NEW.repeat_from := NULL; NEW.repeat_day := NULL; NEW.repeat_by := NULL;
  ELSIF NEW.repeat IS DISTINCT FROM OLD.repeat OR NEW.repeat_from IS DISTINCT FROM OLD.repeat_from THEN NEW.repeat_from := NEW.item_date; NEW.repeat_day := extract(day FROM NEW.item_date); NEW.repeat_by := v_side;
  ELSE NEW.repeat_day := OLD.repeat_day; NEW.repeat_by := OLD.repeat_by; END IF;
  IF NEW.stage = 'done' AND OLD.stage <> 'done' AND NEW.done_at IS NULL THEN NEW.done_at := now(); END IF;
  IF NEW.done_at IS NOT NULL AND OLD.done_at IS NULL THEN NEW.stage := 'done'; END IF;
  IF NEW.done_at IS NULL AND NEW.stage = 'done' THEN NEW.stage := 'working'; END IF;
  IF NEW.stage IN ('returned','accepted','working') AND OLD.stage = 'done' THEN NEW.done_at := NULL; END IF;
  IF NEW.done_at IS NULL THEN NEW.done_by := NULL;
  ELSIF OLD.done_at IS NULL THEN NEW.done_at := now(); NEW.done_by := v_side;
  ELSE NEW.done_by := OLD.done_by; END IF;
  IF NEW.done_at IS NOT NULL THEN NEW.waiting_on := NULL; END IF;
  IF NEW.offer = 'open' AND (NEW.done_at IS NOT NULL OR NEW.assigned <> 'owner' OR NEW.removed_at IS NOT NULL OR NEW.revoked_at IS NOT NULL) THEN NEW.offer := NULL; NEW.offer_words := NULL; NEW.offer_at := NULL; END IF;
  -- Work that goes back to the owner can be offered on again.
  IF NEW.offer = 'yes' AND NEW.assigned = 'owner' AND OLD.assigned = 'assistant' THEN NEW.offer := NULL; NEW.offer_words := NULL; NEW.offer_reply := NULL; NEW.offer_at := NULL; END IF;
  IF NEW.stage IS DISTINCT FROM v_was THEN INSERT INTO public.founder_log (side, about, about_id, what, detail) VALUES (v_side, 'shared', NEW.id::text, NEW.stage, jsonb_build_object('from', v_was)); END IF;
  IF NEW.revoked_at IS DISTINCT FROM OLD.revoked_at THEN INSERT INTO public.founder_log (side, about, about_id, what) VALUES (v_side, 'shared', NEW.id::text, CASE WHEN NEW.revoked_at IS NULL THEN 'shared again' ELSE 'taken back' END); END IF;
  -- Taking a case's work back reopens the case, as a new version, so it can be answered again.
  IF NEW.revoked_at IS NOT NULL AND OLD.revoked_at IS NULL AND NEW.case_id IS NOT NULL THEN
    UPDATE public.founder_cases SET state = 'ready', version = version + 1, updated_at = now() WHERE id = NEW.case_id AND state IN ('approved','following'); END IF;
  RETURN NEW;
END $$;

-- Finishing one round writes the next, once. Work waiting for the owner's look counts as finished here, so their pace never costs a round.
CREATE FUNCTION public.founder_shared_repeat() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_next date;
BEGIN
  IF NEW.repeat IS NOT NULL AND NEW.revoked_at IS NULL AND NEW.removed_at IS NULL
     AND ((NEW.done_at IS NOT NULL AND OLD.done_at IS NULL) OR (NEW.stage = 'review' AND OLD.stage <> 'review')) THEN
    v_next := public.founder_next_day(NEW.repeat, NEW.repeat_from, NEW.repeat_day, greatest(NEW.repeat_from, NEW.item_date, (now() AT TIME ZONE 'America/Detroit')::date));
    INSERT INTO public.founder_shared_items (kind, title, note, item_date, start_time, minutes, assigned, urgent, access, needs_review, created_by, stage, steps, repeat, repeat_from, repeat_day, repeat_by, repeat_of)
    VALUES (NEW.kind, NEW.title, NEW.note, v_next, NEW.start_time, NEW.minutes, NEW.assigned, NEW.urgent, NEW.access, NEW.needs_review, NEW.created_by, 'accepted',
      (SELECT jsonb_agg(s || '{"done":false}' ORDER BY n) FROM jsonb_array_elements(NEW.steps) WITH ORDINALITY AS t(s, n)), NEW.repeat, v_next, NEW.repeat_day, NEW.repeat_by, NEW.id)
    ON CONFLICT (repeat_of) DO NOTHING;
  -- Opening it again takes the next round back, unless someone has already touched it.
  ELSIF NEW.done_at IS NULL AND OLD.done_at IS NOT NULL THEN
    DELETE FROM public.founder_shared_items i WHERE i.repeat_of = NEW.id AND i.updated_at = i.created_at AND i.done_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM public.founder_shared_messages m WHERE m.item_id = i.id) AND NOT EXISTS (SELECT 1 FROM public.founder_shared_files a WHERE a.item_id = i.id);
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER founder_shared_repeat AFTER UPDATE ON public.founder_shared_items FOR EACH ROW EXECUTE FUNCTION public.founder_shared_repeat();
REVOKE ALL ON FUNCTION public.founder_next_day(text, date, integer, date), public.founder_shared_repeat() FROM PUBLIC, anon, authenticated;
