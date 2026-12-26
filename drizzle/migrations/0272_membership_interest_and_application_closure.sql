CREATE TABLE public.membership_application_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  applications_open boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
GRANT SELECT, UPDATE ON public.membership_application_settings TO authenticated;
GRANT ALL ON public.membership_application_settings TO service_role;
ALTER TABLE public.membership_application_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read application settings" ON public.membership_application_settings
  FOR SELECT TO authenticated
  USING ((select public.has_any_role((select auth.uid()), ARRAY['super_admin','admin','manager']::app_role[])));
CREATE POLICY "Admins update application settings" ON public.membership_application_settings
  FOR UPDATE TO authenticated
  USING ((select public.has_any_role((select auth.uid()), ARRAY['super_admin','admin']::app_role[])))
  WITH CHECK ((select public.has_any_role((select auth.uid()), ARRAY['super_admin','admin']::app_role[])));
INSERT INTO public.membership_application_settings (id, applications_open) VALUES (true, false);

CREATE TABLE public.membership_interest (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  first_name text NOT NULL,
  last_name text NOT NULL,
  email text NOT NULL,
  phone text,
  membership_tier text,
  referred_by_member text,
  note text,
  referral_code text,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','invited','applied')),
  invite_token uuid,
  invited_at timestamptz,
  invited_by uuid,
  applied_at timestamptz,
  staff_notes text
);
CREATE UNIQUE INDEX membership_interest_email_key ON public.membership_interest (lower(email));
CREATE UNIQUE INDEX membership_interest_invite_token_key ON public.membership_interest (invite_token) WHERE invite_token IS NOT NULL;
CREATE INDEX membership_interest_created_idx ON public.membership_interest (created_at DESC, id);
GRANT SELECT, UPDATE ON public.membership_interest TO authenticated;
GRANT ALL ON public.membership_interest TO service_role;
ALTER TABLE public.membership_interest ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read membership interest" ON public.membership_interest
  FOR SELECT TO authenticated
  USING ((select public.has_any_role((select auth.uid()), ARRAY['super_admin','admin','manager']::app_role[])));
CREATE POLICY "Staff update membership interest" ON public.membership_interest
  FOR UPDATE TO authenticated
  USING ((select public.has_any_role((select auth.uid()), ARRAY['super_admin','admin','manager']::app_role[])))
  WITH CHECK ((select public.has_any_role((select auth.uid()), ARRAY['super_admin','admin','manager']::app_role[])));
CREATE TRIGGER update_membership_interest_updated_at BEFORE UPDATE ON public.membership_interest
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.membership_applications ADD COLUMN interest_invite_token uuid;

-- Public, read-only: is the application open for this visitor (optionally with a private access link)?
CREATE FUNCTION public.membership_application_access(p_invite uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'open', COALESCE((SELECT applications_open FROM public.membership_application_settings WHERE id), false),
    'invited', p_invite IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.membership_interest WHERE invite_token = p_invite AND status = 'invited')
  );
$$;
REVOKE ALL ON FUNCTION public.membership_application_access(uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.membership_application_access(uuid) TO anon, authenticated, service_role;

CREATE FUNCTION public.enforce_membership_applications_open()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_open boolean; v_interest uuid;
BEGIN
  -- Only website visitors are gated; staff and server-side work are not.
  IF COALESCE(auth.role(), '') NOT IN ('anon', 'authenticated') THEN RETURN NEW; END IF;
  IF auth.uid() IS NOT NULL AND public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager']::app_role[]) THEN
    RETURN NEW;
  END IF;
  IF NEW.interest_invite_token IS NOT NULL THEN
    UPDATE public.membership_interest SET status = 'applied', applied_at = now()
     WHERE invite_token = NEW.interest_invite_token AND status = 'invited'
     RETURNING id INTO v_interest;
    IF v_interest IS NOT NULL THEN RETURN NEW; END IF;
  END IF;
  SELECT applications_open INTO v_open FROM public.membership_application_settings WHERE id;
  IF COALESCE(v_open, false) THEN RETURN NEW; END IF;
  RAISE EXCEPTION 'Membership applications are currently closed.' USING ERRCODE = 'check_violation';
END $$;
REVOKE ALL ON FUNCTION public.enforce_membership_applications_open() FROM public, anon, authenticated;
CREATE TRIGGER a_enforce_membership_applications_open BEFORE INSERT ON public.membership_applications
  FOR EACH ROW EXECUTE FUNCTION public.enforce_membership_applications_open();