CREATE TABLE public.phone_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  call_at timestamptz NOT NULL DEFAULT now(),
  staff_name text NOT NULL,
  caller_name text NOT NULL,
  callback_number text,
  email text,
  requested text,
  reason text NOT NULL,
  urgency text,
  routed_to text,
  action_taken text,
  status text NOT NULL CHECK (status IN ('message_forwarded','transferred','resolved','follow_up_pending')),
  is_pending boolean GENERATED ALWAYS AS (status = 'follow_up_pending') STORED,
  submitted_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX phone_messages_list_idx ON public.phone_messages (is_pending DESC, call_at DESC, id DESC);
CREATE INDEX phone_messages_status_idx ON public.phone_messages (status, call_at DESC);
REVOKE ALL ON public.phone_messages FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.phone_messages TO authenticated;
GRANT ALL ON public.phone_messages TO service_role;
ALTER TABLE public.phone_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY phone_messages_staff_read ON public.phone_messages FOR SELECT TO authenticated USING ((select public.operations_can_work()));

CREATE TABLE public.phone_message_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.phone_messages(id),
  status text NOT NULL CHECK (status IN ('message_forwarded','transferred','resolved','follow_up_pending')),
  routed_to text,
  action_taken text,
  staff_name text NOT NULL,
  submitted_by uuid,
  recorded_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX phone_message_updates_message_idx ON public.phone_message_updates (message_id, recorded_at);
REVOKE ALL ON public.phone_message_updates FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.phone_message_updates TO authenticated;
GRANT ALL ON public.phone_message_updates TO service_role;
ALTER TABLE public.phone_message_updates ENABLE ROW LEVEL SECURITY;
CREATE POLICY phone_message_updates_staff_read ON public.phone_message_updates FOR SELECT TO authenticated USING ((select public.operations_can_work()));

CREATE FUNCTION public.phone_message_clean(p text, p_max integer) RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT NULLIF(left(btrim(coalesce(p,'')), p_max), '')
$$;

CREATE FUNCTION public.phone_message_record(
  p_staff_name text, p_caller_name text, p_callback_number text, p_email text, p_requested text,
  p_reason text, p_urgency text, p_routed_to text, p_action_taken text, p_status text, p_call_at timestamptz DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_id uuid;
  v_staff text := public.phone_message_clean(p_staff_name, 80);
  v_caller text := public.phone_message_clean(p_caller_name, 120);
  v_callback text := public.phone_message_clean(p_callback_number, 40);
  v_email text := public.phone_message_clean(p_email, 255);
  v_reason text := public.phone_message_clean(p_reason, 2000);
  v_routed text := public.phone_message_clean(p_routed_to, 300);
  v_action text := public.phone_message_clean(p_action_taken, 2000);
  v_call timestamptz := coalesce(p_call_at, now());
BEGIN
  IF NOT public.operations_can_work() THEN RAISE EXCEPTION 'Staff access is required'; END IF;
  IF v_staff IS NULL THEN RAISE EXCEPTION 'Enter your name'; END IF;
  IF v_caller IS NULL THEN RAISE EXCEPTION 'Enter the caller''s name'; END IF;
  IF v_reason IS NULL THEN RAISE EXCEPTION 'Enter the reason for the call'; END IF;
  IF p_status IS NULL OR p_status NOT IN ('message_forwarded','transferred','resolved','follow_up_pending') THEN RAISE EXCEPTION 'Choose a status'; END IF;
  IF v_callback IS NULL AND p_status NOT IN ('resolved','transferred') THEN RAISE EXCEPTION 'Enter a callback number'; END IF;
  IF v_email IS NOT NULL AND v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN RAISE EXCEPTION 'Enter a valid email'; END IF;
  IF v_call > now() + interval '5 minutes' THEN RAISE EXCEPTION 'The call time cannot be in the future'; END IF;
  INSERT INTO public.phone_messages (call_at, staff_name, caller_name, callback_number, email, requested, reason, urgency, routed_to, action_taken, status, submitted_by)
  VALUES (v_call, v_staff, v_caller, v_callback, v_email, public.phone_message_clean(p_requested, 200), v_reason, public.phone_message_clean(p_urgency, 300), v_routed, v_action, p_status, auth.uid())
  RETURNING id INTO v_id;
  INSERT INTO public.phone_message_updates (message_id, status, routed_to, action_taken, staff_name, submitted_by)
  VALUES (v_id, p_status, v_routed, v_action, v_staff, auth.uid());
  RETURN v_id;
END $$;

CREATE FUNCTION public.phone_message_update(
  p_message uuid, p_staff_name text, p_status text, p_routed_to text, p_action_taken text
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_staff text := public.phone_message_clean(p_staff_name, 80);
  v_routed text := public.phone_message_clean(p_routed_to, 300);
  v_action text := public.phone_message_clean(p_action_taken, 2000);
  v_row public.phone_messages;
BEGIN
  IF NOT public.operations_can_work() THEN RAISE EXCEPTION 'Staff access is required'; END IF;
  IF v_staff IS NULL THEN RAISE EXCEPTION 'Enter your name'; END IF;
  IF p_status IS NULL OR p_status NOT IN ('message_forwarded','transferred','resolved','follow_up_pending') THEN RAISE EXCEPTION 'Choose a status'; END IF;
  SELECT * INTO v_row FROM public.phone_messages WHERE id = p_message FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Phone message not found'; END IF;
  IF v_routed IS NULL AND v_action IS NULL AND p_status = v_row.status THEN RAISE EXCEPTION 'Add a note or change the status'; END IF;
  INSERT INTO public.phone_message_updates (message_id, status, routed_to, action_taken, staff_name, submitted_by)
  VALUES (p_message, p_status, v_routed, v_action, v_staff, auth.uid());
  UPDATE public.phone_messages SET status = p_status, routed_to = coalesce(v_routed, routed_to), action_taken = coalesce(v_action, action_taken), updated_at = now() WHERE id = p_message;
END $$;

REVOKE ALL ON FUNCTION public.phone_message_clean(text,integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.phone_message_clean(text,integer) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.phone_message_record(text,text,text,text,text,text,text,text,text,text,timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.phone_message_record(text,text,text,text,text,text,text,text,text,text,timestamptz) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.phone_message_update(uuid,text,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.phone_message_update(uuid,text,text,text,text) TO authenticated, service_role;

CREATE POLICY staff_reference_staff_read ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'staff-reference' AND (select public.operations_can_work()));

ALTER PUBLICATION supabase_realtime ADD TABLE public.phone_messages;