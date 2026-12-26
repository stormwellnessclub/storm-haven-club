ALTER TABLE public.events ADD COLUMN IF NOT EXISTS intake_portal_open boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.events.intake_portal_open IS 'Reserved guests see their guest form in their own account; independent of intake_outreach_approved (messages).';

UPDATE public.events SET intake_portal_open = true WHERE id = '231e6465-7831-4541-acab-c802134ba56a';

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
     AND (e.intake_portal_open OR e.intake_outreach_approved)
     AND e.starts_at > now() - interval '7 days'
   ORDER BY e.starts_at, f.created_at;
$$;
REVOKE EXECUTE ON FUNCTION public.my_event_intake_forms() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_event_intake_forms() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.staff_set_event_intake_portal_open(_event_id uuid, _open boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager']::public.app_role[]) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  UPDATE public.events SET intake_portal_open = COALESCE(_open, false)
   WHERE id = _event_id AND intake_closes_at IS NOT NULL;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.staff_set_event_intake_portal_open(uuid, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.staff_set_event_intake_portal_open(uuid, boolean) TO authenticated, service_role;