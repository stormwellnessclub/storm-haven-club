ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS intake_max_images integer NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS intake_max_links integer NOT NULL DEFAULT 2,
  ADD COLUMN IF NOT EXISTS intake_outreach_approved boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.events.intake_outreach_approved IS 'Guest form messages (and the form in the guest profile) go out only when the owner has approved them.';

ALTER TABLE public.event_intake_forms
  ADD COLUMN IF NOT EXISTS print_status text NOT NULL DEFAULT 'not_started',
  ADD COLUMN IF NOT EXISTS print_status_at timestamptz,
  ADD COLUMN IF NOT EXISTS guest_updated_at timestamptz,
  ADD COLUMN IF NOT EXISTS first_opened_at timestamptz,
  ADD COLUMN IF NOT EXISTS reminder_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS outreach_log jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.event_intake_forms
  ADD CONSTRAINT event_intake_forms_print_status_check
  CHECK (print_status IN ('not_started','in_preparation','printed','ready'));

CREATE OR REPLACE FUNCTION public.staff_set_event_intake_print_status(_form_id uuid, _status text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager','front_desk']::public.app_role[]) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  IF _status NOT IN ('not_started','in_preparation','printed','ready') THEN
    RAISE EXCEPTION 'Unknown printing status';
  END IF;
  UPDATE public.event_intake_forms
     SET print_status = _status, print_status_at = now()
   WHERE id = _form_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.staff_set_event_intake_print_status(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.staff_set_event_intake_print_status(uuid, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.staff_update_event_intake_settings(_event_id uuid, _closes_at timestamptz, _max_images integer, _max_links integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager']::public.app_role[]) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  IF _closes_at IS NULL THEN RAISE EXCEPTION 'A deadline is required'; END IF;
  IF _max_images NOT BETWEEN 0 AND 20 OR _max_links NOT BETWEEN 0 AND 10 THEN
    RAISE EXCEPTION 'Limits are out of range';
  END IF;
  UPDATE public.events
     SET intake_closes_at = _closes_at, intake_max_images = _max_images, intake_max_links = _max_links
   WHERE id = _event_id AND intake_closes_at IS NOT NULL;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.staff_update_event_intake_settings(uuid, timestamptz, integer, integer) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.staff_update_event_intake_settings(uuid, timestamptz, integer, integer) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.my_event_intake_forms()
RETURNS TABLE (access_token text, event_title text, starts_at timestamptz, closes_at timestamptz, submitted_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT f.access_token, e.title, e.starts_at, e.intake_closes_at, f.submitted_at
    FROM public.event_intake_forms f
    JOIN public.event_tickets t ON t.id = f.ticket_id
    JOIN public.events e ON e.id = f.event_id
   WHERE t.user_id = auth.uid()
     AND auth.uid() IS NOT NULL
     AND t.status = 'paid'
     AND COALESCE(t.is_gift, false) = false
     AND e.intake_outreach_approved
     AND e.starts_at > now() - interval '7 days'
   ORDER BY e.starts_at;
$$;
REVOKE EXECUTE ON FUNCTION public.my_event_intake_forms() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_event_intake_forms() TO authenticated, service_role;