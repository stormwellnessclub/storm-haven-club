CREATE TABLE public.staff_instant_alert_recipients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,
  phone text NOT NULL UNIQUE,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.staff_instant_alert_recipients FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.staff_instant_alert_recipients TO service_role;
ALTER TABLE public.staff_instant_alert_recipients ENABLE ROW LEVEL SECURITY;

INSERT INTO public.staff_instant_alert_recipients (label, phone) VALUES ('Owner cell', '+13132865070');

CREATE OR REPLACE FUNCTION public.notify_staff_instant_alert() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  BEGIN
    PERFORM net.http_post(
      url := 'https://cqzmrdzwgsujgbjqpoxh.supabase.co/functions/v1/staff-instant-alert',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-internal-token', public.internal_task_token()),
      body := jsonb_build_object('kind', TG_ARGV[0], 'id', NEW.id),
      timeout_milliseconds := 30000
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'staff instant alert not queued (%): %', TG_ARGV[0], SQLERRM;
  END;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.notify_staff_instant_alert() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS staff_instant_alert_spa_request ON public.spa_service_requests;
CREATE TRIGGER staff_instant_alert_spa_request AFTER INSERT ON public.spa_service_requests
  FOR EACH ROW EXECUTE FUNCTION public.notify_staff_instant_alert('spa_request');

DROP TRIGGER IF EXISTS staff_instant_alert_pt_request ON public.training_requests;
CREATE TRIGGER staff_instant_alert_pt_request AFTER INSERT ON public.training_requests
  FOR EACH ROW EXECUTE FUNCTION public.notify_staff_instant_alert('pt_request');

DROP TRIGGER IF EXISTS staff_instant_alert_spa_booking ON public.spa_appointments;
CREATE TRIGGER staff_instant_alert_spa_booking AFTER INSERT ON public.spa_appointments
  FOR EACH ROW EXECUTE FUNCTION public.notify_staff_instant_alert('spa_booking');