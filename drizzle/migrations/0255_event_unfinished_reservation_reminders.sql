CREATE TABLE public.event_checkout_reminder_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  enabled boolean NOT NULL DEFAULT false,
  delay_minutes integer NOT NULL DEFAULT 60 CHECK (delay_minutes BETWEEN 15 AND 1440),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.event_checkout_reminder_settings TO authenticated;
GRANT ALL ON public.event_checkout_reminder_settings TO service_role;
ALTER TABLE public.event_checkout_reminder_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can view event reminder setting" ON public.event_checkout_reminder_settings
  FOR SELECT TO authenticated
  USING ((select public.has_any_role((select auth.uid()), ARRAY['super_admin','admin','manager']::public.app_role[])));
INSERT INTO public.event_checkout_reminder_settings (id, enabled) VALUES (true, false);

CREATE TABLE public.event_checkout_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  ticket_id uuid REFERENCES public.event_tickets(id) ON DELETE SET NULL,
  email text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  due_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting','sent','skipped')),
  skip_reason text,
  email_sent_at timestamptz,
  sms_sent_at timestamptz,
  processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, email)
);
CREATE INDEX event_checkout_reminders_ticket_id_idx ON public.event_checkout_reminders (ticket_id);
GRANT SELECT ON public.event_checkout_reminders TO authenticated;
GRANT ALL ON public.event_checkout_reminders TO service_role;
ALTER TABLE public.event_checkout_reminders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can view event checkout reminders" ON public.event_checkout_reminders
  FOR SELECT TO authenticated
  USING ((select public.has_any_role((select auth.uid()), ARRAY['super_admin','admin','manager']::public.app_role[])));

-- Sets a one-time, self-removing timer for one reminder line.
CREATE OR REPLACE FUNCTION public.arm_event_checkout_reminder(_id uuid, _at timestamptz)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  t timestamp := _at AT TIME ZONE 'UTC';
  job text := 'evt-checkout-' || _id::text;
BEGIN
  PERFORM cron.schedule(job,
    format('%s %s %s %s *', extract(minute from t)::int, extract(hour from t)::int, extract(day from t)::int, extract(month from t)::int),
    format($c$select cron.unschedule(%L); select net.http_post(url:='https://cqzmrdzwgsujgbjqpoxh.supabase.co/functions/v1/event-checkout-reminder', headers:=jsonb_build_object('Content-Type','application/json','x-internal-token',public.internal_task_token()), body:=jsonb_build_object('id',%L), timeout_milliseconds:=60000);$c$, job, _id::text));
END $fn$;
REVOKE ALL ON FUNCTION public.arm_event_checkout_reminder(uuid, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.arm_event_checkout_reminder(uuid, timestamptz) TO service_role;

CREATE OR REPLACE FUNCTION public.track_unfinished_event_reservation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  _email text := lower(trim(coalesce(NEW.buyer_email, '')));
  _delay integer;
  _id uuid;
  _due timestamptz;
BEGIN
  IF NEW.status <> 'pending' OR _email = '' THEN RETURN NEW; END IF;
  BEGIN
    SELECT delay_minutes INTO _delay FROM public.event_checkout_reminder_settings LIMIT 1;
    _due := now() + make_interval(mins => coalesce(_delay, 60));
    INSERT INTO public.event_checkout_reminders (event_id, ticket_id, email, due_at)
    VALUES (NEW.event_id, NEW.id, _email, _due)
    ON CONFLICT (event_id, email) DO NOTHING
    RETURNING id INTO _id;
    IF _id IS NOT NULL THEN
      PERFORM public.arm_event_checkout_reminder(_id, _due);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    -- A reminder problem must never stop someone from reserving.
    RAISE WARNING 'event checkout reminder not set: %', SQLERRM;
  END;
  RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION public.track_unfinished_event_reservation() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER event_tickets_track_unfinished_reservation
AFTER INSERT ON public.event_tickets
FOR EACH ROW EXECUTE FUNCTION public.track_unfinished_event_reservation();