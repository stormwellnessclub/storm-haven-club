CREATE TABLE public.card_link_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purpose text NOT NULL DEFAULT 'pt_card_on_file' CHECK (purpose IN ('pt_card_on_file')),
  member_id uuid REFERENCES public.members(id),
  user_id uuid NOT NULL,
  pass_id uuid REFERENCES public.pt_passes(id),
  stripe_customer_id text NOT NULL CHECK (stripe_customer_id LIKE 'cus_%'),
  recipient_name text NOT NULL,
  recipient_email text NOT NULL,
  send_at timestamptz NOT NULL,
  token_hash text UNIQUE,
  claimed_at timestamptz,
  email_sent_at timestamptz,
  email_error text,
  sms_result text,
  completed_at timestamptz,
  payment_method_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX card_link_requests_member_id_idx ON public.card_link_requests (member_id);
CREATE INDEX card_link_requests_pass_id_idx ON public.card_link_requests (pass_id);
CREATE INDEX card_link_requests_customer_idx ON public.card_link_requests (stripe_customer_id);
-- One open reminder per person and purpose, so a second one can never be queued by mistake.
CREATE UNIQUE INDEX card_link_requests_one_open_idx ON public.card_link_requests (user_id, purpose) WHERE completed_at IS NULL;
GRANT SELECT ON public.card_link_requests TO authenticated;
GRANT ALL ON public.card_link_requests TO service_role;
ALTER TABLE public.card_link_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Managers can view card link requests" ON public.card_link_requests
  FOR SELECT TO authenticated
  USING ((select public.has_any_role((select auth.uid()), ARRAY['super_admin','admin','manager']::public.app_role[])));

-- Removes a reminder's one-time timer once it has run, so nothing keeps firing.
CREATE OR REPLACE FUNCTION public.remove_card_link_timer(_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
BEGIN
  PERFORM cron.unschedule('card-link-' || _id::text);
EXCEPTION WHEN OTHERS THEN
  NULL;
END $fn$;
REVOKE ALL ON FUNCTION public.remove_card_link_timer(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.remove_card_link_timer(uuid) TO service_role;