CREATE TABLE public.account_credit_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  amount_cents integer NOT NULL,
  kind text NOT NULL,
  status text NOT NULL DEFAULT 'posted',
  description text,
  gift_card_id uuid REFERENCES public.gift_cards(id),
  stripe_session_id text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT account_credit_kind_chk CHECK (kind IN ('gift_card_load','spend','adjust','refund')),
  CONSTRAINT account_credit_status_chk CHECK (status IN ('posted','pending','released'))
);
CREATE INDEX account_credit_ledger_user_idx ON public.account_credit_ledger (user_id, created_at DESC);
CREATE INDEX account_credit_ledger_gift_idx ON public.account_credit_ledger (gift_card_id);
CREATE INDEX account_credit_ledger_session_idx ON public.account_credit_ledger (stripe_session_id);
CREATE UNIQUE INDEX account_credit_one_load_per_card ON public.account_credit_ledger (gift_card_id) WHERE kind = 'gift_card_load';

GRANT SELECT ON public.account_credit_ledger TO authenticated;
GRANT ALL ON public.account_credit_ledger TO service_role;
ALTER TABLE public.account_credit_ledger ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own or staff can read account credit" ON public.account_credit_ledger
  FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_any_role((select auth.uid()), ARRAY['super_admin','admin','manager','front_desk','spa_staff']::app_role[])));

CREATE OR REPLACE FUNCTION public.account_credit_balance(p_user_id uuid)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(SUM(amount_cents), 0)::int FROM public.account_credit_ledger
  WHERE user_id = p_user_id AND status IN ('posted','pending');
$$;
REVOKE EXECUTE ON FUNCTION public.account_credit_balance(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.account_credit_balance(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.my_account_credit_balance()
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.account_credit_balance(auth.uid());
$$;
REVOKE EXECUTE ON FUNCTION public.my_account_credit_balance() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_account_credit_balance() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.load_gift_card_to_credit(p_code text, p_user_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_caller uuid := auth.uid();
  v_target uuid;
  v_card public.gift_cards%ROWTYPE;
  v_amount int;
BEGIN
  IF v_caller IS NULL AND current_user NOT IN ('service_role','postgres') THEN
    RETURN jsonb_build_object('success', false, 'error', 'Please sign in first.');
  END IF;
  v_target := COALESCE(p_user_id, v_caller);
  IF v_target IS NULL THEN RETURN jsonb_build_object('success', false, 'error', 'Choose a client.'); END IF;
  IF v_caller IS NOT NULL AND v_target <> v_caller
     AND NOT public.has_any_role(v_caller, ARRAY['super_admin','admin','manager','front_desk']::app_role[]) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Only staff can add credit to another account.');
  END IF;

  SELECT * INTO v_card FROM public.gift_cards WHERE upper(code) = upper(trim(p_code)) FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('success', false, 'error', 'That gift card code wasn''t found.'); END IF;
  IF v_card.status NOT IN ('active','partially_redeemed','partial') THEN
    RETURN jsonb_build_object('success', false, 'error', 'This gift card has already been used or isn''t active.');
  END IF;
  IF v_card.expires_at IS NOT NULL AND v_card.expires_at < now() THEN
    RETURN jsonb_build_object('success', false, 'error', 'This gift card has expired.');
  END IF;
  IF v_card.spa_service_id IS NOT NULL OR v_card.covers_service_ids IS NOT NULL OR v_card.class_offer_key IS NOT NULL OR v_card.service_label IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'This card is for a specific service, so it can''t be turned into account credit.');
  END IF;
  IF v_card.member_only_user_id IS NOT NULL AND v_card.member_only_user_id <> v_target THEN
    RETURN jsonb_build_object('success', false, 'error', 'This card belongs to a different account.');
  END IF;
  v_amount := COALESCE(v_card.balance_cents, 0);
  IF v_amount <= 0 THEN RETURN jsonb_build_object('success', false, 'error', 'This gift card has no balance left.'); END IF;

  UPDATE public.gift_cards SET balance_cents = 0, status = 'redeemed',
    first_redeemed_at = COALESCE(first_redeemed_at, now()), updated_at = now()
  WHERE id = v_card.id;
  INSERT INTO public.gift_card_redemptions (gift_card_id, amount_cents, balance_after_cents, applied_to_type, redeemed_by_user_id, notes)
  VALUES (v_card.id, v_amount, 0, 'account_credit', v_target, 'Moved to Storm account credit');
  INSERT INTO public.account_credit_ledger (user_id, amount_cents, kind, status, description, gift_card_id, created_by)
  VALUES (v_target, v_amount, 'gift_card_load', 'posted', 'Gift card ' || v_card.code, v_card.id, v_caller);

  RETURN jsonb_build_object('success', true, 'added_cents', v_amount, 'balance_cents', public.account_credit_balance(v_target));
END $$;
REVOKE EXECUTE ON FUNCTION public.load_gift_card_to_credit(text, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.load_gift_card_to_credit(text, uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_adjust_account_credit(p_user_id uuid, p_amount_cents int, p_reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager']::app_role[]) THEN
    RETURN jsonb_build_object('success', false, 'error', 'Only admins can adjust credit.');
  END IF;
  IF p_amount_cents = 0 OR coalesce(trim(p_reason),'') = '' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Enter an amount and a reason.');
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('account_credit:' || p_user_id::text));
  IF public.account_credit_balance(p_user_id) + p_amount_cents < 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'That would make the balance negative.');
  END IF;
  INSERT INTO public.account_credit_ledger (user_id, amount_cents, kind, status, description, created_by)
  VALUES (p_user_id, p_amount_cents, 'adjust', 'posted', trim(p_reason), auth.uid());
  RETURN jsonb_build_object('success', true, 'balance_cents', public.account_credit_balance(p_user_id));
END $$;
REVOKE EXECUTE ON FUNCTION public.admin_adjust_account_credit(uuid, int, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_adjust_account_credit(uuid, int, text) TO authenticated, service_role;

-- Checkout holds (service role only)
CREATE OR REPLACE FUNCTION public.reserve_account_credit(p_user_id uuid, p_max_cents int, p_description text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_bal int; v_use int; v_id uuid;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('account_credit:' || p_user_id::text));
  v_bal := public.account_credit_balance(p_user_id);
  v_use := LEAST(GREATEST(v_bal, 0), GREATEST(p_max_cents, 0));
  IF v_use <= 0 THEN RETURN jsonb_build_object('hold_id', null, 'used_cents', 0); END IF;
  INSERT INTO public.account_credit_ledger (user_id, amount_cents, kind, status, description)
  VALUES (p_user_id, -v_use, 'spend', 'pending', p_description) RETURNING id INTO v_id;
  RETURN jsonb_build_object('hold_id', v_id, 'used_cents', v_use);
END $$;
REVOKE EXECUTE ON FUNCTION public.reserve_account_credit(uuid, int, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_account_credit(uuid, int, text) TO service_role;

CREATE OR REPLACE FUNCTION public.set_account_credit_hold(p_hold_id uuid, p_status text, p_session_id text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_status NOT IN ('posted','released','pending') THEN RAISE EXCEPTION 'bad status'; END IF;
  UPDATE public.account_credit_ledger
     SET status = CASE WHEN status = 'pending' THEN p_status ELSE status END,
         stripe_session_id = COALESCE(p_session_id, stripe_session_id),
         updated_at = now()
   WHERE id = p_hold_id AND kind = 'spend';
END $$;
REVOKE EXECUTE ON FUNCTION public.set_account_credit_hold(uuid, text, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_account_credit_hold(uuid, text, text) TO service_role;