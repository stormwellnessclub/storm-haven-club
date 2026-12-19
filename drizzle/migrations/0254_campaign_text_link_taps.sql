CREATE TABLE public.campaign_sms_links (
  code text PRIMARY KEY DEFAULT encode(extensions.gen_random_bytes(6), 'hex'),
  campaign_id uuid NOT NULL REFERENCES public.marketing_campaigns(id) ON DELETE CASCADE,
  phone text NOT NULL,
  user_id uuid,
  email text,
  url text NOT NULL,
  clicks integer NOT NULL DEFAULT 0,
  first_clicked_at timestamptz,
  last_clicked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (campaign_id, phone)
);
GRANT SELECT ON public.campaign_sms_links TO authenticated;
GRANT ALL ON public.campaign_sms_links TO service_role;
ALTER TABLE public.campaign_sms_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Managers can view campaign text taps" ON public.campaign_sms_links
  FOR SELECT TO authenticated
  USING ((select public.has_any_role((select auth.uid()), ARRAY['super_admin','admin','manager']::public.app_role[])));

CREATE OR REPLACE FUNCTION public.record_campaign_sms_tap(p_code text)
RETURNS text
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.campaign_sms_links
     SET clicks = clicks + 1,
         first_clicked_at = COALESCE(first_clicked_at, now()),
         last_clicked_at = now()
   WHERE code = p_code
  RETURNING url;
$$;
REVOKE EXECUTE ON FUNCTION public.record_campaign_sms_tap(text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_campaign_sms_tap(text) TO service_role;