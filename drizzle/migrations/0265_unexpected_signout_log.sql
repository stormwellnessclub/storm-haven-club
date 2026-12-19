CREATE TABLE public.unexpected_signout_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  happened_at timestamptz NOT NULL,
  reason text NOT NULL CHECK (char_length(reason) <= 300),
  route text CHECK (char_length(route) <= 200),
  user_agent text CHECK (char_length(user_agent) <= 400),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX unexpected_signout_log_user_idx ON public.unexpected_signout_log (user_id, happened_at DESC);
REVOKE ALL ON public.unexpected_signout_log FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.unexpected_signout_log TO authenticated;
GRANT ALL ON public.unexpected_signout_log TO service_role;
ALTER TABLE public.unexpected_signout_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "People record their own unexpected sign-outs" ON public.unexpected_signout_log
  FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Only administrators read unexpected sign-outs" ON public.unexpected_signout_log
  FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')) OR (select public.has_role((select auth.uid()), 'super_admin')));