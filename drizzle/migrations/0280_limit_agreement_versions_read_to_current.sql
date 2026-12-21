DROP POLICY agreement_versions_read ON public.membership_agreement_versions;
CREATE POLICY agreement_versions_read_current ON public.membership_agreement_versions
  FOR SELECT TO anon, authenticated USING (is_current);