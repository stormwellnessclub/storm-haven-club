ALTER TABLE public.events ADD COLUMN IF NOT EXISTS intake_closes_at timestamptz;
COMMENT ON COLUMN public.events.intake_closes_at IS 'When set, each paid ticket gets a guest print-request form that stays editable until this time.';

CREATE TABLE public.event_intake_forms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  ticket_id uuid NOT NULL UNIQUE REFERENCES public.event_tickets(id) ON DELETE CASCADE,
  access_token text NOT NULL UNIQUE DEFAULT encode(extensions.gen_random_bytes(24), 'hex'),
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  files jsonb NOT NULL DEFAULT '[]'::jsonb,
  submitted_at timestamptz,
  link_sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX event_intake_forms_event_id_idx ON public.event_intake_forms (event_id);

GRANT SELECT ON public.event_intake_forms TO authenticated;
GRANT ALL ON public.event_intake_forms TO service_role;
ALTER TABLE public.event_intake_forms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Staff can view event guest forms" ON public.event_intake_forms
  FOR SELECT TO authenticated
  USING ((select public.has_any_role((select auth.uid()), ARRAY['super_admin','admin','manager','front_desk']::public.app_role[])));

CREATE POLICY "Staff can view event guest uploads" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'event-intake-uploads'
    AND (select public.has_any_role((select auth.uid()), ARRAY['super_admin','admin','manager','front_desk']::public.app_role[])));

CREATE OR REPLACE FUNCTION public.create_event_intake_form_for_paid_ticket()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'paid' AND EXISTS (
    SELECT 1 FROM public.events e WHERE e.id = NEW.event_id AND e.intake_closes_at IS NOT NULL
  ) THEN
    INSERT INTO public.event_intake_forms (event_id, ticket_id)
    VALUES (NEW.event_id, NEW.id)
    ON CONFLICT (ticket_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.create_event_intake_form_for_paid_ticket() FROM public, anon, authenticated;

CREATE TRIGGER event_tickets_create_intake_form
  AFTER INSERT OR UPDATE OF status ON public.event_tickets
  FOR EACH ROW EXECUTE FUNCTION public.create_event_intake_form_for_paid_ticket();

UPDATE public.events SET intake_closes_at = '2026-12-18 01:00:00+00' WHERE slug = 'the-2027-blueprint';

INSERT INTO public.event_intake_forms (event_id, ticket_id)
SELECT t.event_id, t.id FROM public.event_tickets t
JOIN public.events e ON e.id = t.event_id
WHERE e.slug = 'the-2027-blueprint' AND t.status = 'paid'
ON CONFLICT (ticket_id) DO NOTHING;