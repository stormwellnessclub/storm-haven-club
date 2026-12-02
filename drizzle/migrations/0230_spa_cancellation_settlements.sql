CREATE TABLE public.spa_cancellation_settlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id uuid NOT NULL UNIQUE REFERENCES public.spa_appointments(id) ON DELETE CASCADE,
  choice text NOT NULL CHECK (choice IN ('refund','credit')),
  status text NOT NULL DEFAULT 'processing' CHECK (status IN ('processing','done')),
  card_charged_cents integer NOT NULL DEFAULT 0,
  refund_cents integer NOT NULL DEFAULT 0,
  fee_kept_cents integer NOT NULL DEFAULT 0,
  credit_cents integer NOT NULL DEFAULT 0,
  credit_gift_card_id uuid REFERENCES public.gift_cards(id),
  gift_card_restored_cents integer NOT NULL DEFAULT 0,
  stripe_refund_id text,
  decided_by uuid NOT NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX spa_cancellation_settlements_credit_idx ON public.spa_cancellation_settlements (credit_gift_card_id);

GRANT SELECT ON public.spa_cancellation_settlements TO authenticated;
GRANT ALL ON public.spa_cancellation_settlements TO service_role;
ALTER TABLE public.spa_cancellation_settlements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Spa staff read cancellation settlements" ON public.spa_cancellation_settlements
  FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager','spa_staff','front_desk']::app_role[]));

-- Finishes a settlement in one locked step: puts back any gift card used on the booking and,
-- for "credit", issues a client-only spa credit for the money paid. Service role only.
CREATE OR REPLACE FUNCTION public.finish_spa_cancellation_settlement(p_settlement_id uuid, p_credit_cents integer, p_stripe_refund_id text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  s public.spa_cancellation_settlements;
  a public.spa_appointments;
  v_gift_code text; v_gift_cents integer := 0; v_card_id uuid; v_code text; v_name text; v_email text;
BEGIN
  SELECT * INTO s FROM public.spa_cancellation_settlements WHERE id = p_settlement_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Settlement not found'; END IF;
  IF s.status = 'done' THEN RETURN jsonb_build_object('already', true); END IF;
  SELECT * INTO a FROM public.spa_appointments WHERE id = s.appointment_id FOR UPDATE;

  v_gift_code := a.covered_checkout->>'gift_card_code';
  v_gift_cents := round(coalesce((a.covered_checkout->>'gift_card_amount')::numeric, 0) * 100)::integer;
  IF v_gift_code IS NOT NULL AND v_gift_cents > 0 THEN
    UPDATE public.gift_cards
       SET balance_cents = least(amount_cents, balance_cents + v_gift_cents),
           status = CASE WHEN status IN ('redeemed','active') THEN 'active' ELSE status END,
           notes = concat_ws(E'\n', notes, format('Restored $%s from cancelled spa appointment on %s', to_char(v_gift_cents/100.0, 'FM999990.00'), a.appointment_date)),
           updated_at = now()
     WHERE code = v_gift_code;
  ELSE
    v_gift_cents := 0;
  END IF;

  IF s.choice = 'credit' AND coalesce(p_credit_cents, 0) > 0 THEN
    SELECT nullif(trim(concat_ws(' ', p.first_name, p.last_name)), ''), coalesce(p.email, a.guest_email)
      INTO v_name, v_email FROM public.profiles p WHERE p.id = a.user_id;
    v_code := 'STORM-' || upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 4));
    INSERT INTO public.gift_cards (code, amount_cents, balance_cents, recipient_name, recipient_email, payment_method, purchase_source,
      status, issued_by, notes, service_label, member_only_user_id, purchaser_user_id, delivered_at)
    VALUES (v_code, p_credit_cents, p_credit_cents, coalesce(v_name, 'Spa client'), coalesce(v_email, ''), 'comp', 'admin',
      'active', s.decided_by, format('Spa credit from cancelled %s on %s (kept on file instead of a refund)', a.service_name, a.appointment_date),
      'Spa credit', a.user_id, a.user_id, now())
    RETURNING id INTO v_card_id;
  END IF;

  UPDATE public.spa_cancellation_settlements
     SET status = 'done', credit_cents = CASE WHEN choice = 'credit' THEN coalesce(p_credit_cents, 0) ELSE 0 END,
         credit_gift_card_id = v_card_id, gift_card_restored_cents = v_gift_cents,
         stripe_refund_id = p_stripe_refund_id, updated_at = now()
   WHERE id = s.id;
  RETURN jsonb_build_object('credit_code', v_code, 'gift_card_restored_cents', v_gift_cents);
END $$;
REVOKE ALL ON FUNCTION public.finish_spa_cancellation_settlement(uuid, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finish_spa_cancellation_settlement(uuid, integer, text) TO service_role;