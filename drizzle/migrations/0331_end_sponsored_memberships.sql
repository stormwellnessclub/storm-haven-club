-- Sponsored (free) memberships end by themselves after the end date saved on the member.
-- The end date is the last day of access; the membership ends the next morning, Detroit time.
-- Only members marked subscription_status = 'sponsored' with an end date are ever touched.
-- No charges, refunds, emails or texts. Safe to run twice.
CREATE OR REPLACE FUNCTION public.end_sponsored_memberships()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'America/Detroit')::date;
  v_count integer;
BEGIN
  WITH ended AS (
    UPDATE public.members m
       SET status = 'cancelled', updated_at = now()
     WHERE m.subscription_status = 'sponsored'
       AND m.status IN ('active', 'past_due', 'frozen')
       AND m.membership_end_date < v_today
       -- A half-typed or mistaken date must not end anyone.
       AND m.membership_end_date > COALESCE(m.membership_start_date, DATE '2026-01-01')
       -- Someone with a saved Stripe plan is being billed, so staff must end it with the normal cancel.
       AND m.stripe_subscription_id IS NULL
       AND m.annual_fee_subscription_id IS NULL
    RETURNING m.id, m.membership_end_date
  ), marked AS (
    INSERT INTO public.member_cancellation_records (member_id, outcome, left_on, note)
    SELECT id, 'per_agreement', membership_end_date, 'Sponsored membership reached its end date. Ended automatically.'
      FROM ended
    ON CONFLICT (member_id) DO NOTHING
  )
  SELECT count(*) INTO v_count FROM ended;
  RETURN v_count;
END;
$$;
REVOKE ALL ON FUNCTION public.end_sponsored_memberships() FROM PUBLIC, anon, authenticated;

-- Once a day, 5:10 AM in summer and 4:10 AM in winter, before the club opens.
SELECT cron.schedule('end-sponsored-memberships-daily', '10 9 * * *', 'SELECT public.end_sponsored_memberships()');
