CREATE TABLE public.pt_trainer_schedule_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_table text NOT NULL CHECK (source_table IN ('pt_trainer_availability','pt_trainer_overrides')),
  row_id uuid NOT NULL,
  instructor_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('update','delete')),
  row_data jsonb NOT NULL,
  changed_by uuid,
  changed_by_name text,
  changed_at timestamptz NOT NULL DEFAULT now(),
  restored_at timestamptz,
  restored_by uuid
);
CREATE INDEX pt_trainer_schedule_history_trainer_idx ON public.pt_trainer_schedule_history (instructor_id, source_table, changed_at DESC);
CREATE INDEX pt_trainer_schedule_history_row_idx ON public.pt_trainer_schedule_history (row_id, changed_at DESC);
REVOKE ALL ON public.pt_trainer_schedule_history FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.pt_trainer_schedule_history TO authenticated;
GRANT ALL ON public.pt_trainer_schedule_history TO service_role;
ALTER TABLE public.pt_trainer_schedule_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read trainer schedule history" ON public.pt_trainer_schedule_history FOR SELECT TO authenticated
  USING ((SELECT public.has_any_role((SELECT auth.uid()), ARRAY['admin','super_admin','manager','front_desk']::public.app_role[])));

CREATE FUNCTION public.pt_log_trainer_schedule_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_name text;
BEGIN
  IF TG_OP = 'UPDATE' AND (to_jsonb(OLD) - 'updated_at') = (to_jsonb(NEW) - 'updated_at') THEN
    RETURN NULL;
  END IF;
  IF v_uid IS NOT NULL THEN
    SELECT nullif(trim(coalesce(p.first_name,'') || ' ' || coalesce(p.last_name,'')), '') INTO v_name
    FROM public.profiles p WHERE p.user_id = v_uid LIMIT 1;
  END IF;
  INSERT INTO public.pt_trainer_schedule_history (source_table, row_id, instructor_id, action, row_data, changed_by, changed_by_name)
  VALUES (TG_TABLE_NAME, OLD.id, OLD.instructor_id, lower(TG_OP), to_jsonb(OLD), v_uid, v_name);
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.pt_log_trainer_schedule_change() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER pt_trainer_availability_history AFTER UPDATE OR DELETE ON public.pt_trainer_availability
  FOR EACH ROW EXECUTE FUNCTION public.pt_log_trainer_schedule_change();
CREATE TRIGGER pt_trainer_overrides_history AFTER UPDATE OR DELETE ON public.pt_trainer_overrides
  FOR EACH ROW EXECUTE FUNCTION public.pt_log_trainer_schedule_change();

CREATE FUNCTION public.pt_restore_trainer_schedule_row(p_history_id uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  h public.pt_trainer_schedule_history%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_any_role(auth.uid(), ARRAY['admin','super_admin','manager','front_desk']::public.app_role[]) THEN
    RAISE EXCEPTION 'Only staff can restore trainer hours.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO h FROM public.pt_trainer_schedule_history WHERE id = p_history_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'That removed entry was not found.'; END IF;
  IF h.action <> 'delete' THEN RAISE EXCEPTION 'Only removed entries can be restored.'; END IF;
  IF h.restored_at IS NOT NULL THEN RAISE EXCEPTION 'This entry was already restored.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.instructors i WHERE i.id = h.instructor_id) THEN
    RAISE EXCEPTION 'This trainer no longer exists.';
  END IF;
  IF h.source_table = 'pt_trainer_availability' THEN
    IF EXISTS (SELECT 1 FROM public.pt_trainer_availability WHERE id = h.row_id) THEN RAISE EXCEPTION 'These hours are already on the schedule.'; END IF;
    INSERT INTO public.pt_trainer_availability SELECT * FROM jsonb_populate_record(NULL::public.pt_trainer_availability, h.row_data);
  ELSE
    IF EXISTS (SELECT 1 FROM public.pt_trainer_overrides WHERE id = h.row_id) THEN RAISE EXCEPTION 'This entry is already on the schedule.'; END IF;
    INSERT INTO public.pt_trainer_overrides SELECT * FROM jsonb_populate_record(NULL::public.pt_trainer_overrides, h.row_data);
  END IF;
  UPDATE public.pt_trainer_schedule_history SET restored_at = now(), restored_by = auth.uid() WHERE id = h.id;
  RETURN jsonb_build_object('success', true, 'row_id', h.row_id);
END $$;
REVOKE ALL ON FUNCTION public.pt_restore_trainer_schedule_row(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pt_restore_trainer_schedule_row(uuid) TO authenticated, service_role;