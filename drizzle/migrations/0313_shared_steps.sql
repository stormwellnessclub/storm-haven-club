-- Steps and a follow-up time on shared work, for the assistant's own page.
-- Work shared for a reply only stays closed to changes, so the rule below now covers both new fields.
ALTER TABLE public.founder_shared_items
  ADD COLUMN steps jsonb CHECK (steps IS NULL OR (jsonb_typeof(steps) = 'array' AND pg_column_size(steps) <= 16000)),
  ADD COLUMN follow_up_at timestamptz;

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
    IF OLD.access <> 'own' AND (NEW.title, NEW.note, NEW.item_date, NEW.start_time, NEW.minutes, NEW.assigned, NEW.urgent, NEW.done_at, NEW.removed_at, NEW.stage, NEW.steps, NEW.follow_up_at)
       IS DISTINCT FROM (OLD.title, OLD.note, OLD.item_date, OLD.start_time, OLD.minutes, OLD.assigned, OLD.urgent, OLD.done_at, OLD.removed_at, OLD.stage, OLD.steps, OLD.follow_up_at) THEN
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
