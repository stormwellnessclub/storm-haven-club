-- One email to each sponsored member, 30 days before their sponsored membership ends,
-- with a private link to apply for a membership (applications are closed to the public).
-- The list of who was told is server-only: front desk must not see end dates.
-- Safe to run twice. Nothing here charges anyone or changes a membership.
CREATE TABLE IF NOT EXISTS public.sponsored_ending_notices (
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  end_date date NOT NULL,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  PRIMARY KEY (member_id, end_date)
);
ALTER TABLE public.sponsored_ending_notices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sponsored_ending_notices FROM anon, authenticated;
GRANT ALL ON public.sponsored_ending_notices TO service_role;

-- Who is due an email today. Each row is claimed first, so overlapping runs cannot email twice;
-- a claim whose email never went out is picked up again the next day. A changed end date gets its own notice.
-- p_dry_run lists them without claiming or creating a link.
CREATE OR REPLACE FUNCTION public.claim_sponsored_ending_notices(p_dry_run boolean DEFAULT false)
RETURNS TABLE (member_id uuid, email text, first_name text, end_date date, invite_token uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
DECLARE
  v_today date := (now() AT TIME ZONE 'America/Detroit')::date;
  m record;
  i public.membership_interest;
  v_token uuid;
BEGIN
  FOR m IN
    SELECT x.id, x.email, x.first_name, x.last_name, x.phone, x.membership_end_date
      FROM public.members x
     WHERE x.subscription_status = 'sponsored'
       AND x.status IN ('active', 'past_due', 'frozen')
       AND x.membership_end_date BETWEEN v_today AND v_today + 30
       AND x.membership_end_date > COALESCE(x.membership_start_date, DATE '2026-01-01')
       AND x.stripe_subscription_id IS NULL
       AND x.annual_fee_subscription_id IS NULL
       AND COALESCE(btrim(x.email), '') <> ''
       AND NOT EXISTS (SELECT 1 FROM public.sponsored_ending_notices n
                        WHERE n.member_id = x.id AND n.end_date = x.membership_end_date
                          AND (n.sent_at IS NOT NULL OR n.claimed_at > now() - interval '12 hours'))
  LOOP
    v_token := NULL;
    IF NOT p_dry_run THEN
      INSERT INTO public.sponsored_ending_notices AS n (member_id, end_date) VALUES (m.id, m.membership_end_date)
      ON CONFLICT (member_id, end_date) DO UPDATE SET claimed_at = now()
        WHERE n.sent_at IS NULL AND n.claimed_at <= now() - interval '12 hours';
      CONTINUE WHEN NOT FOUND;

      SELECT * INTO i FROM public.membership_interest WHERE lower(email) = lower(btrim(m.email)) FOR UPDATE;
      IF i.id IS NULL THEN
        v_token := gen_random_uuid();
        INSERT INTO public.membership_interest (first_name, last_name, email, phone, status, invite_token, invited_at, staff_notes)
        VALUES (m.first_name, m.last_name, btrim(m.email), m.phone, 'invited', v_token, now(), 'Sponsored membership ending: invited to apply to renew.');
      ELSIF i.status = 'invited' AND i.invite_token IS NOT NULL THEN
        v_token := i.invite_token;
      ELSIF i.status = 'declined' OR (i.status = 'applied' AND i.applied_at > now() - interval '60 days') THEN
        v_token := NULL; -- staff passed on them, or they have already applied: the email goes without an apply button
      ELSE
        v_token := gen_random_uuid();
        UPDATE public.membership_interest
           SET status = 'invited', invite_token = v_token, invited_at = now(), invite_opened_at = NULL,
               applied_at = NULL, application_id = NULL,
               staff_notes = concat_ws(E'\n', NULLIF(staff_notes, ''), 'Sponsored membership ending: invited to apply to renew.')
         WHERE id = i.id;
      END IF;
    END IF;
    member_id := m.id; email := btrim(m.email); first_name := m.first_name; end_date := m.membership_end_date; invite_token := v_token;
    RETURN NEXT;
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_sponsored_ending_notices(boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_sponsored_ending_notices(boolean) TO service_role;

-- Every day at 11 AM in summer, 10 AM in winter.
SELECT cron.schedule(
  'sponsored-ending-notice-daily',
  '0 15 * * *',
  $c$select net.http_post(url:='https://cqzmrdzwgsujgbjqpoxh.supabase.co/functions/v1/sponsored-ending-notice', headers:=jsonb_build_object('Content-Type','application/json','x-internal-token',public.internal_task_token()), body:='{}'::jsonb, timeout_milliseconds:=60000);$c$
);
