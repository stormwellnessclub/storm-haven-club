CREATE TABLE public.member_link_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  code_hash text NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX member_link_codes_user_id_idx ON public.member_link_codes (user_id, created_at DESC);
CREATE INDEX member_link_codes_member_id_idx ON public.member_link_codes (member_id, created_at DESC);
GRANT ALL ON public.member_link_codes TO service_role;
ALTER TABLE public.member_link_codes ENABLE ROW LEVEL SECURITY;

-- The one unlinked, live membership whose email matches this account (none if the account already has one).
CREATE OR REPLACE FUNCTION public.member_link_candidate(_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
  SELECT m.id
  FROM public.members m
  JOIN auth.users u ON lower(u.email) = lower(m.email)
  WHERE u.id = _user_id
    AND m.user_id IS NULL
    AND m.status::text IN ('pending_activation', 'active', 'frozen', 'suspended', 'past_due')
    AND NOT EXISTS (SELECT 1 FROM public.members x WHERE x.user_id = _user_id)
  ORDER BY m.created_at DESC
  LIMIT 1;
$fn$;
REVOKE ALL ON FUNCTION public.member_link_candidate(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.member_link_candidate(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.has_unlinked_membership()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
  SELECT auth.uid() IS NOT NULL AND public.member_link_candidate(auth.uid()) IS NOT NULL;
$fn$;
REVOKE ALL ON FUNCTION public.has_unlinked_membership() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_unlinked_membership() TO authenticated, service_role;

-- Server only: store a freshly generated code for this account and say where to email it.
CREATE OR REPLACE FUNCTION public.member_link_issue_code(_user_id uuid, _code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_member_id uuid;
  v_email text;
  v_first text;
BEGIN
  IF _user_id IS NULL OR _code IS NULL OR _code !~ '^[0-9]{6}$' THEN
    RETURN jsonb_build_object('status', 'none');
  END IF;

  v_member_id := public.member_link_candidate(_user_id);
  IF v_member_id IS NULL THEN
    RETURN jsonb_build_object('status', 'none');
  END IF;

  IF EXISTS (SELECT 1 FROM public.member_link_codes
             WHERE user_id = _user_id AND created_at > now() - interval '60 seconds') THEN
    RETURN jsonb_build_object('status', 'wait');
  END IF;

  IF (SELECT count(*) FROM public.member_link_codes
      WHERE member_id = v_member_id AND created_at > now() - interval '24 hours') >= 5 THEN
    RETURN jsonb_build_object('status', 'limit');
  END IF;

  -- Only the newest code works.
  UPDATE public.member_link_codes
  SET expires_at = now()
  WHERE user_id = _user_id AND used_at IS NULL AND expires_at > now();

  INSERT INTO public.member_link_codes (user_id, member_id, code_hash, expires_at)
  VALUES (_user_id, v_member_id,
          encode(sha256(convert_to(_code || ':' || _user_id::text, 'UTF8')), 'hex'),
          now() + interval '15 minutes');

  SELECT m.email, m.first_name INTO v_email, v_first FROM public.members m WHERE m.id = v_member_id;
  RETURN jsonb_build_object('status', 'sent', 'email', v_email, 'first_name', v_first);
END;
$fn$;
REVOKE ALL ON FUNCTION public.member_link_issue_code(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.member_link_issue_code(uuid, text) TO service_role;

-- The signed-in person enters the emailed code; only then is the membership attached.
CREATE OR REPLACE FUNCTION public.confirm_member_link(_code text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_uid uuid := auth.uid();
  r public.member_link_codes%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RETURN 'none';
  END IF;

  SELECT * INTO r FROM public.member_link_codes
  WHERE user_id = v_uid AND used_at IS NULL
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN RETURN 'none'; END IF;
  IF r.expires_at <= now() THEN RETURN 'expired'; END IF;
  IF r.attempts >= 5 THEN RETURN 'locked'; END IF;

  IF r.code_hash <> encode(sha256(convert_to(coalesce(trim(_code), '') || ':' || v_uid::text, 'UTF8')), 'hex') THEN
    UPDATE public.member_link_codes SET attempts = attempts + 1 WHERE id = r.id;
    RETURN CASE WHEN r.attempts + 1 >= 5 THEN 'locked' ELSE 'wrong' END;
  END IF;

  UPDATE public.members
  SET user_id = v_uid, updated_at = now()
  WHERE id = r.member_id
    AND user_id IS NULL
    AND id = public.member_link_candidate(v_uid);

  IF NOT FOUND THEN RETURN 'none'; END IF;

  UPDATE public.member_link_codes SET used_at = now() WHERE id = r.id;
  RETURN 'linked';
END;
$fn$;
REVOKE ALL ON FUNCTION public.confirm_member_link(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirm_member_link(text) TO authenticated, service_role;

-- Sign-up no longer attaches a membership from an email match alone.
CREATE OR REPLACE FUNCTION public.auto_link_member_on_profile_create()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
BEGIN
  -- Linking now needs the emailed code (confirm_member_link) or a staff action.
  RETURN NEW;
END;
$fn$;

-- Returns the caller's already-linked membership; it no longer links by email.
CREATE OR REPLACE FUNCTION public.link_member_by_email()
RETURNS TABLE(id uuid, member_id text, email text, first_name text, last_name text, status text, membership_type text, user_id uuid, activated_at timestamp with time zone, activation_deadline timestamp with time zone, approved_at timestamp with time zone, gender text, is_founding_member boolean, annual_fee_paid_at timestamp with time zone, locked_start_date date)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN;
  END IF;
  RETURN QUERY
  SELECT m.id, m.member_id::text, m.email::text, m.first_name::text, m.last_name::text, m.status::text,
         m.membership_type::text, m.user_id, m.activated_at::timestamptz, m.activation_deadline::timestamptz,
         m.approved_at::timestamptz, m.gender::text, m.is_founding_member::boolean,
         m.annual_fee_paid_at::timestamptz, m.locked_start_date::date
  FROM public.members m
  WHERE m.user_id = auth.uid()
  LIMIT 1;
END;
$fn$;