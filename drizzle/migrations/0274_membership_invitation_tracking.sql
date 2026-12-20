ALTER TABLE public.membership_interest
  ADD COLUMN invite_sent_at timestamptz,
  ADD COLUMN invite_sent_by uuid,
  ADD COLUMN invite_send_count integer NOT NULL DEFAULT 0,
  ADD COLUMN invite_email_id text,
  ADD COLUMN invite_email_status text,
  ADD COLUMN invite_opened_at timestamptz,
  ADD COLUMN reminder_due_at timestamptz,
  ADD COLUMN reminder_sent_at timestamptz,
  ADD COLUMN reminder_email_id text,
  ADD COLUMN declined_at timestamptz,
  ADD COLUMN declined_by uuid,
  ADD COLUMN application_id uuid;
CREATE INDEX membership_interest_application_idx ON public.membership_interest (application_id) WHERE application_id IS NOT NULL;

ALTER TABLE public.membership_interest DROP CONSTRAINT membership_interest_status_check;
ALTER TABLE public.membership_interest ADD CONSTRAINT membership_interest_status_check
  CHECK (status IN ('new','invited','applied','declined'));

ALTER TABLE public.membership_application_settings
  ADD COLUMN invite_reminder_enabled boolean NOT NULL DEFAULT false;

-- Is the application open for this visitor? A valid private link also records its first open.
CREATE OR REPLACE FUNCTION public.membership_application_access(p_invite uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_invited boolean := false;
BEGIN
  IF p_invite IS NOT NULL THEN
    SELECT true INTO v_invited FROM public.membership_interest WHERE invite_token = p_invite AND status = 'invited';
    IF COALESCE(v_invited, false) THEN
      UPDATE public.membership_interest SET invite_opened_at = now()
       WHERE invite_token = p_invite AND status = 'invited' AND invite_opened_at IS NULL;
    END IF;
  END IF;
  RETURN jsonb_build_object(
    'open', COALESCE((SELECT applications_open FROM public.membership_application_settings WHERE id), false),
    'invited', COALESCE(v_invited, false));
END $$;
REVOKE ALL ON FUNCTION public.membership_application_access(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.membership_application_access(uuid) TO anon, authenticated, service_role;

-- Once the application exists, link it to the request it came from.
CREATE FUNCTION public.link_application_to_interest()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.interest_invite_token IS NOT NULL THEN
    UPDATE public.membership_interest SET application_id = NEW.id
     WHERE invite_token = NEW.interest_invite_token AND status = 'applied' AND application_id IS NULL;
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.link_application_to_interest() FROM public, anon, authenticated;
CREATE TRIGGER link_application_to_interest AFTER INSERT ON public.membership_applications
  FOR EACH ROW EXECUTE FUNCTION public.link_application_to_interest();

-- One reminder timer per invitation; it removes itself when it runs.
CREATE FUNCTION public.arm_membership_invite_reminder(_id uuid, _at timestamptz)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  t timestamp := greatest(_at, now() + interval '2 minutes') AT TIME ZONE 'UTC';
  job text := 'mi-rem-' || _id::text;
BEGIN
  PERFORM cron.schedule(job,
    format('%s %s %s %s *', extract(minute from t)::int, extract(hour from t)::int, extract(day from t)::int, extract(month from t)::int),
    format($c$select cron.unschedule(%L); select net.http_post(url:='https://cqzmrdzwgsujgbjqpoxh.supabase.co/functions/v1/membership-invite', headers:=jsonb_build_object('Content-Type','application/json','x-internal-token',public.internal_task_token()), body:=jsonb_build_object('action','remind','id',%L), timeout_milliseconds:=60000);$c$, job, _id::text));
END $fn$;
REVOKE ALL ON FUNCTION public.arm_membership_invite_reminder(uuid, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.arm_membership_invite_reminder(uuid, timestamptz) TO service_role;

-- Access removed, link replaced, applied or passed over: cancel the waiting reminder.
CREATE FUNCTION public.cancel_membership_invite_reminder()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
BEGIN
  IF OLD.reminder_due_at IS NOT NULL AND OLD.reminder_sent_at IS NULL
     AND (NEW.status <> 'invited' OR NEW.invite_token IS DISTINCT FROM OLD.invite_token) THEN
    PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'mi-rem-' || OLD.id::text;
    NEW.reminder_due_at := NULL;
  END IF;
  RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION public.cancel_membership_invite_reminder() FROM public, anon, authenticated;
CREATE TRIGGER cancel_membership_invite_reminder BEFORE UPDATE ON public.membership_interest
  FOR EACH ROW EXECUTE FUNCTION public.cancel_membership_invite_reminder();