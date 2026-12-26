ALTER TABLE public.card_setup_attempts DROP CONSTRAINT card_setup_attempts_source_check;
ALTER TABLE public.card_setup_attempts ADD CONSTRAINT card_setup_attempts_source_check
  CHECK (source = ANY (ARRAY['self_service','admin_portal','checkout_link','member_portal','admin_nonmember_link','unknown']));
CREATE INDEX IF NOT EXISTS card_setup_attempts_setup_intent_idx ON public.card_setup_attempts (stripe_setup_intent);
CREATE INDEX IF NOT EXISTS card_setup_attempts_link_user_idx ON public.card_setup_attempts ((metadata->>'user_id'), created_at DESC) WHERE source = 'admin_nonmember_link';

CREATE OR REPLACE FUNCTION public.staff_card_link_status(p_user_id uuid)
RETURNS TABLE(status text, sent_at timestamptz, completed_at timestamptz, card_brand text, card_last4 text, decline_code text, decline_message text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager','front_desk']::public.app_role[]) THEN
    RAISE EXCEPTION 'Not authorized' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT c.status, c.created_at, c.completed_at, c.card_brand, c.card_last4, c.decline_code, c.decline_message
      FROM public.card_setup_attempts c
     WHERE c.source = 'admin_nonmember_link' AND c.metadata->>'user_id' = p_user_id::text
     ORDER BY c.created_at DESC LIMIT 1;
END $$;
REVOKE ALL ON FUNCTION public.staff_card_link_status(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.staff_card_link_status(uuid) TO authenticated, service_role;