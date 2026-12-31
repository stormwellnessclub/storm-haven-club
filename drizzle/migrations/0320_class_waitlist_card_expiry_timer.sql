-- SQL-only one-time expiry; external recovery is a separate row-change webhook.
CREATE FUNCTION public.arm_class_waitlist_card_recovery(p_id uuid,p_at timestamptz)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE t timestamp:=greatest(p_at,now()+interval '2 minutes') AT TIME ZONE 'UTC'; job text:='class-card-'||p_id;
BEGIN
 PERFORM cron.schedule(job,format('%s %s %s %s *',extract(minute from t)::int,extract(hour from t)::int,extract(day from t)::int,extract(month from t)::int),
 format($c$select cron.unschedule(%L);select public.expire_class_waitlist_card(%L::uuid);$c$,job,p_id::text));
END $$;
REVOKE ALL ON FUNCTION public.arm_class_waitlist_card_recovery(uuid,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.arm_class_waitlist_card_recovery(uuid,timestamptz) TO service_role;

ALTER POLICY staff_read ON public.class_waitlist_card_attempts USING((select public.has_any_role((select auth.uid()),ARRAY['super_admin','admin','manager','front_desk']::public.app_role[])));
