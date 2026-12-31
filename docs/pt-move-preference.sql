CREATE TABLE public.pt_move_preferences (
 user_id uuid PRIMARY KEY REFERENCES auth.users(id),
 remember_availability_override boolean NOT NULL DEFAULT false
);
GRANT SELECT ON public.pt_move_preferences TO authenticated;
GRANT ALL ON public.pt_move_preferences TO service_role;
ALTER TABLE public.pt_move_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY owner_reads_move_preference ON public.pt_move_preferences FOR SELECT TO authenticated
 USING (user_id = auth.uid() AND public.founder_side() = 'owner');

CREATE FUNCTION public.pt_move_preference(p_remember boolean DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_owner boolean := coalesce(public.founder_side() = 'owner', false); v_remember boolean;
BEGIN
 IF p_remember IS NOT NULL THEN
  IF NOT v_owner THEN RAISE EXCEPTION 'Owner access required'; END IF;
  INSERT INTO pt_move_preferences VALUES(auth.uid(), p_remember)
  ON CONFLICT (user_id) DO UPDATE SET remember_availability_override = excluded.remember_availability_override;
 END IF;
 SELECT remember_availability_override INTO v_remember FROM pt_move_preferences WHERE user_id = auth.uid();
 RETURN jsonb_build_object('owner',v_owner,'remember',v_owner AND coalesce(v_remember,false));
END $$;
REVOKE ALL ON FUNCTION public.pt_move_preference(boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pt_move_preference(boolean) TO authenticated;

CREATE FUNCTION public.pt_move_appointment(
 p_appointment_id uuid, p_starts_at timestamptz DEFAULT NULL, p_duration_minutes integer DEFAULT NULL,
 p_instructor_id uuid DEFAULT NULL, p_location_id uuid DEFAULT NULL, p_force boolean DEFAULT false,
 p_reason text DEFAULT NULL, p_clear_instructor boolean DEFAULT false, p_override_reason text DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r jsonb;
BEGIN
 r := public.pt_reschedule_appointment(p_appointment_id,p_starts_at,p_duration_minutes,p_instructor_id,p_location_id,p_force,p_reason,p_clear_instructor,p_override_reason);
 IF NOT coalesce((r->>'success')::boolean,false) AND NOT coalesce((r->>'hard')::boolean,false)
 AND coalesce((r->'conflict'->>'has_conflict')::boolean,false)
 AND NOT public.pt_slot_hard_conflict(r->'conflict')
 AND coalesce(public.founder_side() = 'owner',false)
 AND EXISTS(SELECT 1 FROM pt_move_preferences WHERE user_id=auth.uid() AND remember_availability_override) THEN
  r := public.pt_reschedule_appointment(p_appointment_id,p_starts_at,p_duration_minutes,p_instructor_id,p_location_id,true,p_reason,p_clear_instructor,'Owner-approved move outside trainer availability (remembered choice)');
 END IF;
 RETURN r;
END $$;
REVOKE ALL ON FUNCTION public.pt_move_appointment(uuid,timestamptz,integer,uuid,uuid,boolean,text,boolean,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pt_move_appointment(uuid,timestamptz,integer,uuid,uuid,boolean,text,boolean,text) TO authenticated;