-- Security fixes for the selected findings (December 25, 2026).

-- 1) Mother's Day vouchers: shown only to the account they are linked to.
--    Sign-ups are confirmed automatically, so a matching email does not prove who owns a voucher.
CREATE OR REPLACE FUNCTION public.get_my_mothers_day_vouchers()
 RETURNS TABLE(id uuid, code text, status mothers_day_voucher_status, buyer_user_id uuid, buyer_name text, buyer_email text, recipient_name text, recipient_email text, massage_choice text, massage_duration integer, expires_at timestamp with time zone, amount_paid_cents integer, purchased_at timestamp with time zone, is_gift_to_me boolean, is_purchaser boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT
    v.id,
    v.code,
    v.status,
    v.buyer_user_id,
    v.buyer_name,
    CASE WHEN v.buyer_user_id = auth.uid() THEN v.buyer_email ELSE NULL END,
    v.recipient_name,
    v.recipient_email,
    v.massage_choice,
    v.massage_duration,
    v.expires_at,
    CASE WHEN v.buyer_user_id = auth.uid() THEN v.amount_paid_cents ELSE NULL END,
    v.purchased_at,
    COALESCE(v.recipient_user_id = auth.uid(), false),
    COALESCE(v.buyer_user_id = auth.uid(), false)
  FROM public.mothers_day_vouchers v
  WHERE auth.uid() IS NOT NULL
    AND (v.buyer_user_id = auth.uid() OR v.recipient_user_id = auth.uid())
  ORDER BY v.purchased_at DESC;
$function$;

ALTER POLICY "Buyers view own vouchers" ON public.mothers_day_vouchers
  USING (buyer_user_id = auth.uid() OR recipient_user_id = auth.uid());

-- 2) Application history: who and when come from the signed-in staff member, and the
--    status recorded must be the application's real current status.
CREATE OR REPLACE FUNCTION public.guard_application_status_history()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
DECLARE v_status text;
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  NEW.changed_by := auth.uid();
  NEW.created_at := now();
  SELECT a.status::text INTO v_status FROM public.membership_applications a WHERE a.id = NEW.application_id;
  IF v_status IS NULL OR v_status IS DISTINCT FROM NEW.new_status THEN
    RAISE EXCEPTION 'History can only record the application''s current status' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $function$;
CREATE TRIGGER trg_guard_application_status_history BEFORE INSERT ON public.application_status_history
  FOR EACH ROW EXECUTE FUNCTION public.guard_application_status_history();

-- 3) Billing contact notes: author and time are always the signed-in staff member and now,
--    and cannot be rewritten later.
CREATE OR REPLACE FUNCTION public.guard_billing_outreach_log()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.created_by := auth.uid();
    NEW.created_by_email := public.current_user_email_lower();
    NEW.created_at := now();
  ELSE
    NEW.created_by := OLD.created_by;
    NEW.created_by_email := OLD.created_by_email;
    NEW.created_at := OLD.created_at;
    NEW.member_id := OLD.member_id;
  END IF;
  RETURN NEW;
END $function$;
CREATE TRIGGER trg_guard_billing_outreach_log BEFORE INSERT OR UPDATE ON public.billing_outreach_logs
  FOR EACH ROW EXECUTE FUNCTION public.guard_billing_outreach_log();

-- 4) Amenity visits logged by members: recent visits only, once per amenity per day.
CREATE OR REPLACE FUNCTION public.guard_member_amenity_log()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon')
     OR public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager','front_desk','spa_staff']::app_role[]) THEN
    RETURN NEW;
  END IF;
  IF NEW.used_at IS NULL THEN NEW.used_at := now(); END IF;
  IF NEW.used_at > now() + interval '5 minutes' OR NEW.used_at < now() - interval '36 hours' THEN
    RAISE EXCEPTION 'Amenity visits can only be logged for today or yesterday.' USING ERRCODE = '42501';
  END IF;
  IF NEW.check_in_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM public.check_ins c WHERE c.id = NEW.check_in_id AND c.member_id = NEW.member_id) THEN
    RAISE EXCEPTION 'That check-in belongs to a different member.' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (
       SELECT 1 FROM public.amenity_usage_logs l
        WHERE l.member_id = NEW.member_id AND l.amenity_type = NEW.amenity_type
          AND (l.used_at AT TIME ZONE 'America/Detroit')::date = (NEW.used_at AT TIME ZONE 'America/Detroit')::date) THEN
    RAISE EXCEPTION 'You already logged this amenity for that day.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $function$;
CREATE TRIGGER trg_guard_member_amenity_log BEFORE INSERT ON public.amenity_usage_logs
  FOR EACH ROW EXECUTE FUNCTION public.guard_member_amenity_log();

-- 5) Training requests: the free-text times note has a sensible maximum length.
ALTER TABLE public.training_requests
  ADD CONSTRAINT training_requests_preferred_times_length
  CHECK (preferred_times IS NULL OR char_length(preferred_times) <= 4000);

-- 6) Fitness profiles: a suspended member cannot add or change one.
CREATE OR REPLACE FUNCTION public.own_member_not_suspended(p_member_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.members m
     WHERE m.id = p_member_id AND m.user_id = auth.uid() AND m.status::text <> 'suspended');
$function$;
REVOKE ALL ON FUNCTION public.own_member_not_suspended(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.own_member_not_suspended(uuid) TO authenticated, service_role;
ALTER POLICY "Users can create their own fitness profile" ON public.member_fitness_profiles
  TO authenticated
  WITH CHECK (auth.uid() = user_id AND public.own_member_not_suspended(member_id));
ALTER POLICY "Users can update their own fitness profile" ON public.member_fitness_profiles
  TO authenticated
  USING (auth.uid() = user_id AND public.own_member_not_suspended(member_id))
  WITH CHECK (auth.uid() = user_id AND public.own_member_not_suspended(member_id));

-- 7) Café orders placed by customers always start as pending and belong to the customer's own
--    membership; only staff complete an order. (Verified café reviews rely on completed orders.)
CREATE OR REPLACE FUNCTION public.guard_customer_cafe_order_insert()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon')
     OR public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager','cafe_staff','front_desk']::app_role[]) THEN
    RETURN NEW;
  END IF;
  NEW.status := 'pending';
  NEW.completed_at := NULL;
  NEW.ready_notified_at := NULL;
  NEW.delay_notified_at := NULL;
  IF NEW.member_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM public.members m WHERE m.id = NEW.member_id AND m.user_id = auth.uid()) THEN
    RAISE EXCEPTION 'An order can only be placed on your own membership.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $function$;
CREATE TRIGGER trg_guard_customer_cafe_order_insert BEFORE INSERT ON public.cafe_orders
  FOR EACH ROW EXECUTE FUNCTION public.guard_customer_cafe_order_insert();

-- 8) Money owed: nobody edits a balance on their own account, including by moving it to another member.
CREATE OR REPLACE FUNCTION public.guard_own_billing_arrears()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE v_old uuid; v_new uuid;
BEGIN
  IF TG_OP <> 'INSERT' THEN v_old := OLD.member_id; END IF;
  IF TG_OP <> 'DELETE' THEN v_new := NEW.member_id; END IF;
  IF auth.uid() IS NOT NULL
     AND EXISTS (SELECT 1 FROM public.members m WHERE m.user_id = auth.uid() AND (m.id = v_old OR m.id = v_new)) THEN
    RAISE EXCEPTION 'You cannot change billing balances on your own account' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $function$;

-- 9) Spa treatments still in preview are visible only to staff.
ALTER POLICY "Anyone can view active spa services" ON public.spa_services
  USING (is_active AND public_menu);
CREATE POLICY "Front desk can view all spa services" ON public.spa_services
  FOR SELECT TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['front_desk']::app_role[]));

-- 10) Event ticket prices on an existing event change only by an admin.
CREATE OR REPLACE FUNCTION public.guard_event_price_change()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
BEGIN
  IF current_user IN ('authenticated', 'anon')
     AND (NEW.member_price_cents IS DISTINCT FROM OLD.member_price_cents
          OR NEW.non_member_price_cents IS DISTINCT FROM OLD.non_member_price_cents)
     AND NOT public.has_any_role(auth.uid(), ARRAY['super_admin','admin']::app_role[]) THEN
    RAISE EXCEPTION 'Only an admin can change ticket prices on an existing event.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $function$;
CREATE TRIGGER trg_guard_event_price_change BEFORE UPDATE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.guard_event_price_change();

-- 11) Café items and add-ons in a hidden category are hidden from the public too.
ALTER POLICY "Public can view active menu items" ON public.cafe_menu_items
  USING (is_active = true AND (category_id IS NULL OR EXISTS (
    SELECT 1 FROM public.cafe_menu_categories c WHERE c.id = cafe_menu_items.category_id AND c.is_active = true)));
ALTER POLICY "Public can view active addons" ON public.cafe_menu_addons
  USING (is_active = true AND (category_id IS NULL OR EXISTS (
    SELECT 1 FROM public.cafe_menu_categories c WHERE c.id = cafe_menu_addons.category_id AND c.is_active = true)));
CREATE POLICY "Cafe staff can view cafe menu items" ON public.cafe_menu_items
  FOR SELECT TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['cafe_staff']::app_role[]));
CREATE POLICY "Cafe staff can view cafe menu addons" ON public.cafe_menu_addons
  FOR SELECT TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['cafe_staff']::app_role[]));
CREATE POLICY "Cafe staff can view cafe menu categories" ON public.cafe_menu_categories
  FOR SELECT TO authenticated USING (public.has_any_role(auth.uid(), ARRAY['cafe_staff']::app_role[]));

-- 12) Training packages: staff cannot sell a package to their own account (the owner can).
CREATE OR REPLACE FUNCTION public.guard_own_pt_sale()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  IF auth.uid() IS NULL OR NEW.user_id IS DISTINCT FROM auth.uid()
     OR public.has_role(auth.uid(), 'super_admin'::app_role) THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT'
     OR NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.unit_price_cents IS DISTINCT FROM OLD.unit_price_cents
     OR NEW.price_override_cents IS DISTINCT FROM OLD.price_override_cents
     OR NEW.sessions_per_pack IS DISTINCT FROM OLD.sessions_per_pack
     OR NEW.sessions_override IS DISTINCT FROM OLD.sessions_override
     OR NEW.quantity IS DISTINCT FROM OLD.quantity
     OR NEW.payment_method IS DISTINCT FROM OLD.payment_method THEN
    RAISE EXCEPTION 'You cannot sell a training package to your own account. Ask the owner to record it.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $function$;
CREATE TRIGGER trg_guard_own_pt_sale BEFORE INSERT OR UPDATE ON public.pt_sale_intents
  FOR EACH ROW EXECUTE FUNCTION public.guard_own_pt_sale();

-- 13) Referral points change only through referral rewards and redemptions, or by the owner on someone else's account.
CREATE OR REPLACE FUNCTION public.guard_referral_points_balance()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
BEGIN
  IF current_user IN ('authenticated', 'anon')
     AND NEW.referral_points_balance IS DISTINCT FROM OLD.referral_points_balance
     AND (NOT public.has_role(auth.uid(), 'super_admin'::app_role) OR OLD.user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Referral points change only through referral rewards and redemptions.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $function$;
CREATE TRIGGER trg_guard_referral_points_balance BEFORE UPDATE ON public.members
  FOR EACH ROW EXECUTE FUNCTION public.guard_referral_points_balance();

-- 14) Class passes: staff cannot issue a pass to their own account or add classes to their own pass (the owner can).
CREATE OR REPLACE FUNCTION public.guard_own_class_pass_staff()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
DECLARE
  v_uid uuid := auth.uid();
  changed text[];
  bad text;
  v_used integer;
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') OR v_uid IS NULL THEN RETURN NEW; END IF;
  IF public.has_role(v_uid, 'super_admin'::app_role) THEN RETURN NEW; END IF;
  -- Customers are already limited by the existing pass rules; this covers staff accounts.
  IF NOT public.is_privileged_row_writer() THEN RETURN NEW; END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.user_id = v_uid THEN
      RAISE EXCEPTION 'You cannot issue a class pass to your own account. Ask the owner to record it.' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.user_id = v_uid AND OLD.user_id IS DISTINCT FROM v_uid THEN
    RAISE EXCEPTION 'You cannot move a class pass to your own account.' USING ERRCODE = '42501';
  END IF;
  IF OLD.user_id IS DISTINCT FROM v_uid THEN RETURN NEW; END IF;

  changed := public.changed_columns(to_jsonb(OLD), to_jsonb(NEW));
  FOREACH bad IN ARRAY changed LOOP
    IF NOT (bad = ANY(ARRAY['classes_remaining','status','updated_at'])) THEN
      RAISE EXCEPTION 'You cannot change % on your own class pass. Ask the owner to record it.', bad USING ERRCODE = '42501';
    END IF;
  END LOOP;
  IF NEW.classes_remaining > OLD.classes_remaining THEN
    SELECT
      (SELECT count(*) FROM public.class_bookings b WHERE b.pass_id = NEW.id AND b.status::text <> 'cancelled')
    + (SELECT count(*) FROM public.kids_care_bookings k WHERE k.pass_id = NEW.id AND k.status::text <> 'cancelled')
    INTO v_used;
    IF NEW.classes_remaining > COALESCE(OLD.classes_total, OLD.classes_remaining) - v_used THEN
      RAISE EXCEPTION 'You cannot add classes to your own class pass. Ask the owner to record it.' USING ERRCODE = '42501';
    END IF;
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status::text NOT IN ('active','exhausted') THEN
    RAISE EXCEPTION 'You cannot change the status of your own class pass.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $function$;
CREATE TRIGGER trg_guard_own_class_pass_staff BEFORE INSERT OR UPDATE ON public.class_passes
  FOR EACH ROW EXECUTE FUNCTION public.guard_own_class_pass_staff();

-- 15) Staff action history: the author is always the signed-in staff member, payment references are
--     recorded only by the server, and an entry cannot be rewritten afterwards.
CREATE OR REPLACE FUNCTION public.guard_admin_action_log()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.performed_by := auth.uid();
    NEW.created_at := now();
    NEW.undone_at := NULL;
    NEW.undone_by := NULL;
    NEW.action_data := COALESCE(NEW.action_data, '{}'::jsonb) - 'payment_intent_id' - 'charge_amount' - 'charge_id';
  ELSE
    NEW.member_id := OLD.member_id;
    NEW.action_type := OLD.action_type;
    NEW.action_data := OLD.action_data;
    NEW.performed_by := OLD.performed_by;
    NEW.can_undo := OLD.can_undo;
    NEW.undo_expires_at := OLD.undo_expires_at;
    NEW.created_at := OLD.created_at;
    IF NEW.undone_at IS DISTINCT FROM OLD.undone_at OR NEW.undone_by IS DISTINCT FROM OLD.undone_by THEN
      NEW.undone_by := auth.uid();
    END IF;
  END IF;
  RETURN NEW;
END $function$;
CREATE TRIGGER trg_guard_admin_action_log BEFORE INSERT OR UPDATE ON public.admin_action_log
  FOR EACH ROW EXECUTE FUNCTION public.guard_admin_action_log();

-- 16) Gift cards whose payment was refunded or disputed are put on hold and cannot be spent.
ALTER TABLE public.gift_cards
  ADD COLUMN IF NOT EXISTS payment_hold_reason text,
  ADD COLUMN IF NOT EXISTS payment_hold_at timestamptz,
  ADD COLUMN IF NOT EXISTS refunded_cents integer NOT NULL DEFAULT 0;
COMMENT ON COLUMN public.gift_cards.payment_hold_reason IS 'Set by the payment system when the purchase was refunded or disputed (refunded, disputed, dispute_lost). While set, the card cannot be spent.';
COMMENT ON COLUMN public.gift_cards.refunded_cents IS 'How much of the purchase Stripe has refunded so far.';

CREATE OR REPLACE FUNCTION public.guard_gift_card_payment_hold()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $function$
BEGIN
  IF current_user IN ('authenticated', 'anon')
     AND (NEW.payment_hold_reason IS DISTINCT FROM OLD.payment_hold_reason
          OR NEW.payment_hold_at IS DISTINCT FROM OLD.payment_hold_at
          OR NEW.refunded_cents IS DISTINCT FROM OLD.refunded_cents)
     AND NOT public.has_any_role(auth.uid(), ARRAY['super_admin','admin']::app_role[]) THEN
    RAISE EXCEPTION 'Only an admin can change a gift card''s payment hold.' USING ERRCODE = '42501';
  END IF;
  IF OLD.payment_hold_reason IS NOT NULL AND NEW.payment_hold_reason IS NOT NULL
     AND (NEW.balance_cents < OLD.balance_cents
          OR (NEW.status = 'redeemed' AND OLD.status IS DISTINCT FROM 'redeemed')
          OR (NEW.redeemed_class_pass_id IS NOT NULL AND OLD.redeemed_class_pass_id IS NULL)) THEN
    RAISE EXCEPTION 'This gift card is on hold because its payment was refunded or disputed.' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $function$;
CREATE TRIGGER trg_guard_gift_card_payment_hold BEFORE UPDATE ON public.gift_cards
  FOR EACH ROW EXECUTE FUNCTION public.guard_gift_card_payment_hold();

-- 17) Invitation requests: a repeat form no longer replaces the saved request; it is kept beside it for staff.
ALTER TABLE public.membership_interest
  ADD COLUMN IF NOT EXISTS later_submissions jsonb NOT NULL DEFAULT '[]'::jsonb;
COMMENT ON COLUMN public.membership_interest.later_submissions IS 'Repeat forms sent for the same email after the first request. Not verified; the original request is never overwritten by them.';

-- 18) Rules inside existing functions: café credit once per order, each training session counted once,
--     gift cards on hold refused at the desk, a paid pay period is not re-stamped, amenity points once a day.
CREATE OR REPLACE FUNCTION public.redeem_cafe_credit(_member_id uuid, _cafe_order_id uuid, _cart_items jsonb, _cash_to_apply_cents integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_item jsonb;
  v_menu_id uuid;
  v_qty int;
  v_unit_cents int;
  v_use_qty int;
  v_remaining int;
  v_item_discount int := 0;
  v_balance bigint;
  v_cash_applied int := 0;
  v_ledger_ids uuid[] := ARRAY[]::uuid[];
  v_id uuid;
  v_name text;
BEGIN
  IF NOT has_any_role(auth.uid(), ARRAY['super_admin','admin','manager','cafe_staff']::app_role[]) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  -- Credit is taken once per order: a repeat of the same request changes nothing.
  IF _cafe_order_id IS NULL THEN
    RAISE EXCEPTION 'An order is required to use café credit';
  END IF;
  PERFORM 1 FROM cafe_orders WHERE id = _cafe_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found';
  END IF;
  IF EXISTS (SELECT 1 FROM cafe_credit_ledger WHERE cafe_order_id = _cafe_order_id AND kind IN ('redemption_item','redemption_cash')) THEN
    RAISE EXCEPTION 'Café credit was already applied to this order';
  END IF;

  -- Lock prepaid rows for this member
  PERFORM 1 FROM cafe_prepaid_items WHERE member_id = _member_id FOR UPDATE;

  -- Walk cart items, deduct prepaid
  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(_cart_items, '[]'::jsonb))
  LOOP
    v_menu_id := NULLIF(v_item->>'menu_item_id', '')::uuid;
    v_qty := COALESCE((v_item->>'quantity')::int, 0);
    v_unit_cents := COALESCE((v_item->>'unit_price_cents')::int, 0);
    v_name := COALESCE(v_item->>'name', 'Item');
    IF v_menu_id IS NULL OR v_qty <= 0 THEN CONTINUE; END IF;

    SELECT quantity_remaining INTO v_remaining
    FROM cafe_prepaid_items
    WHERE member_id = _member_id AND menu_item_id = v_menu_id;

    IF v_remaining IS NULL OR v_remaining = 0 THEN CONTINUE; END IF;

    v_use_qty := LEAST(v_remaining, v_qty);

    UPDATE cafe_prepaid_items
      SET quantity_remaining = quantity_remaining - v_use_qty, updated_at = now()
      WHERE member_id = _member_id AND menu_item_id = v_menu_id;

    v_item_discount := v_item_discount + (v_use_qty * v_unit_cents);

    INSERT INTO cafe_credit_ledger(
      member_id, kind, item_quantity, menu_item_id, menu_item_name,
      amount_cents, cafe_order_id, reason, created_by
    ) VALUES (
      _member_id, 'redemption_item', -v_use_qty, v_menu_id, v_name,
      -(v_use_qty * v_unit_cents), _cafe_order_id,
      'Prepaid item redemption', auth.uid()
    ) RETURNING id INTO v_id;
    v_ledger_ids := v_ledger_ids || v_id;
  END LOOP;

  -- Apply cash credit
  IF _cash_to_apply_cents > 0 THEN
    SELECT COALESCE(SUM(amount_cents), 0) INTO v_balance
    FROM cafe_credit_ledger WHERE member_id = _member_id;

    v_cash_applied := LEAST(_cash_to_apply_cents, GREATEST(v_balance, 0)::int);

    IF v_cash_applied > 0 THEN
      INSERT INTO cafe_credit_ledger(
        member_id, kind, amount_cents, cafe_order_id, reason, created_by
      ) VALUES (
        _member_id, 'redemption_cash', -v_cash_applied, _cafe_order_id,
        'Cash credit applied', auth.uid()
      ) RETURNING id INTO v_id;
      v_ledger_ids := v_ledger_ids || v_id;
    END IF;
  END IF;

  -- Final balance
  SELECT COALESCE(SUM(amount_cents), 0) INTO v_balance
  FROM cafe_credit_ledger WHERE member_id = _member_id;

  RETURN jsonb_build_object(
    'item_discount_cents', v_item_discount,
    'cash_applied_cents', v_cash_applied,
    'remaining_balance_cents', v_balance,
    'ledger_ids', to_jsonb(v_ledger_ids)
  );
END $function$;

CREATE OR REPLACE FUNCTION public.pt_record_session_payment(p_appointment_ids uuid[], p_method text, p_amount_cents integer DEFAULT NULL::integer, p_paid_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_reference text DEFAULT NULL::text, p_note text DEFAULT NULL::text, p_stripe_payment_intent_id text DEFAULT NULL::text, p_idempotency_key text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_payment public.pt_payments%ROWTYPE;
  v_user uuid;
  v_total integer := 0;
  v_appt public.pt_appointments%ROWTYPE;
  v_id uuid;
  v_alloc integer;
  v_remaining integer;
  v_count integer := 0;
  v_amount integer;
BEGIN
  IF NOT public.pt_is_financial_staff(auth.uid()) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF p_method NOT IN ('card','cash','check','terminal','bank_transfer','other') THEN
    RAISE EXCEPTION 'Unsupported payment method %', p_method;
  END IF;
  -- Each session counts once, however many times it was sent.
  p_appointment_ids := ARRAY(SELECT DISTINCT x FROM unnest(p_appointment_ids) AS x WHERE x IS NOT NULL);
  IF COALESCE(array_length(p_appointment_ids,1),0) = 0 THEN
    RAISE EXCEPTION 'Select at least one session';
  END IF;

  IF p_idempotency_key IS NOT NULL THEN
    SELECT * INTO v_payment FROM public.pt_payments WHERE idempotency_key = p_idempotency_key;
    IF FOUND THEN
      RETURN jsonb_build_object('success', true, 'duplicate', true, 'payment_id', v_payment.id);
    END IF;
  END IF;
  IF p_stripe_payment_intent_id IS NOT NULL THEN
    SELECT * INTO v_payment FROM public.pt_payments WHERE stripe_payment_intent_id = p_stripe_payment_intent_id;
    IF FOUND THEN
      RETURN jsonb_build_object('success', true, 'duplicate', true, 'payment_id', v_payment.id);
    END IF;
  END IF;

  FOREACH v_id IN ARRAY p_appointment_ids LOOP
    SELECT * INTO v_appt FROM public.pt_appointments WHERE id = v_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Session not found'; END IF;
    IF COALESCE(v_appt.payment_status,'unpaid') NOT IN ('unpaid','past_due') THEN
      RAISE EXCEPTION 'PT_ALREADY_SETTLED: session on % is already settled (%)',
        to_char(v_appt.starts_at, 'Mon DD, YYYY'), v_appt.payment_status;
    END IF;
    IF v_user IS NULL THEN v_user := v_appt.user_id;
    ELSIF v_user <> v_appt.user_id THEN RAISE EXCEPTION 'All sessions must belong to one client'; END IF;
    v_total := v_total + COALESCE(v_appt.amount_due_cents, 0);
    v_count := v_count + 1;
  END LOOP;

  v_amount := COALESCE(p_amount_cents, v_total);
  IF v_amount <= 0 THEN
    RAISE EXCEPTION 'PT_INVALID_AMOUNT: payment amount must be greater than zero';
  END IF;
  IF v_amount > v_total THEN
    RAISE EXCEPTION 'PT_OVERPAYMENT: amount exceeds the % owed on the selected sessions',
      to_char(v_total / 100.0, 'FM999999990.00');
  END IF;

  INSERT INTO public.pt_payments (
    user_id, amount_cents, method, status, stripe_payment_intent_id,
    reference, note, paid_at, recorded_by, idempotency_key
  ) VALUES (
    v_user, v_amount, p_method, 'succeeded', p_stripe_payment_intent_id,
    p_reference, p_note, COALESCE(p_paid_at, now()), auth.uid(), p_idempotency_key
  ) RETURNING * INTO v_payment;

  v_remaining := v_payment.amount_cents;
  FOR v_appt IN SELECT * FROM public.pt_appointments WHERE id = ANY(p_appointment_ids) ORDER BY starts_at LOOP
    v_count := v_count - 1;
    IF v_count = 0 THEN
      v_alloc := v_remaining;
    ELSE
      v_alloc := LEAST(v_remaining, COALESCE(v_appt.amount_due_cents,0));
    END IF;
    v_remaining := v_remaining - v_alloc;

    INSERT INTO public.pt_payment_allocations (payment_id, appointment_id, amount_cents)
    VALUES (v_payment.id, v_appt.id, v_alloc)
    ON CONFLICT DO NOTHING;

    UPDATE public.pt_appointments
       SET payment_status = 'paid',
           payment_method = CASE WHEN p_method = 'card' THEN 'card' ELSE 'manual_' || p_method END,
           paid_at = COALESCE(p_paid_at, now()),
           stripe_payment_intent_id = COALESCE(p_stripe_payment_intent_id, stripe_payment_intent_id),
           payment_note = COALESCE(p_note, payment_note),
           updated_at = now()
     WHERE id = v_appt.id;
  END LOOP;

  RETURN jsonb_build_object('success', true, 'duplicate', false, 'payment_id', v_payment.id,
                            'amount_cents', v_payment.amount_cents);
END;
$function$;

CREATE OR REPLACE FUNCTION public.staff_apply_spa_gift_card(p_appointment_id uuid, p_code text, p_apply boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  ap public.spa_appointments%ROWTYPE;
  g public.gift_cards%ROWTYPE;
  s public.spa_services%ROWTYPE;
  v_base int;
  v_cover int;
  v_deduct int;
  v_gift boolean := false;
  v_code text := upper(btrim(coalesce(p_code, '')));
BEGIN
  IF NOT public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager','front_desk','spa_staff']::app_role[]) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Only staff can apply gift cards.');
  END IF;
  IF v_code = '' THEN RETURN jsonb_build_object('ok', false, 'error', 'Enter a gift card code.'); END IF;

  SELECT * INTO ap FROM public.spa_appointments WHERE id = p_appointment_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'error', 'Appointment not found.'); END IF;
  IF ap.status IN ('cancelled','no_show') THEN RETURN jsonb_build_object('ok', false, 'error', 'This appointment was cancelled.'); END IF;
  IF ap.payment_method IN ('gift_card','mothers_day_voucher','credit','spa_package') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'This appointment is already covered.');
  END IF;
  IF coalesce(ap.amount_paid, 0) > 0 AND (ap.payment_intent_id IS NOT NULL OR ap.payment_method IN ('cash','check','other')) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'A payment is already recorded for this appointment.');
  END IF;

  SELECT * INTO g FROM public.gift_cards WHERE upper(code) = v_code FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'error', 'That gift card code was not found.'); END IF;
  IF g.status = 'void' THEN RETURN jsonb_build_object('ok', false, 'error', 'This gift card was cancelled.'); END IF;
  IF g.payment_hold_reason IS NOT NULL THEN RETURN jsonb_build_object('ok', false, 'error', 'This gift card is on hold because its payment was refunded or disputed.'); END IF;
  IF g.status IN ('pending','scheduled') THEN RETURN jsonb_build_object('ok', false, 'error', 'This gift card is not active yet.'); END IF;
  IF g.status = 'redeemed' OR g.balance_cents <= 0 THEN RETURN jsonb_build_object('ok', false, 'error', 'This gift card has already been used.'); END IF;
  IF g.expires_at IS NOT NULL AND g.expires_at < now() THEN RETURN jsonb_build_object('ok', false, 'error', 'This gift card has expired.'); END IF;
  IF g.member_only_user_id IS NOT NULL AND ap.user_id IS DISTINCT FROM g.member_only_user_id THEN
    RETURN jsonb_build_object('ok', false, 'error', 'This massage was bought at member price, so only the member who bought it can use it.');
  END IF;

  SELECT * INTO s FROM public.spa_services WHERE id::text = ap.service_id;
  v_base := round(coalesce(ap.member_price, ap.service_price, 0) * 100)::int;
  IF v_base <= 0 THEN RETURN jsonb_build_object('ok', false, 'error', 'This appointment has no price to cover.'); END IF;

  v_gift := g.covers_service_ids IS NOT NULL AND ap.service_id = ANY(g.covers_service_ids::text[])
    AND g.amount_cents IS NOT NULL AND g.balance_cents = g.amount_cents
    AND s.id IS NOT NULL AND ap.duration_minutes = s.duration_minutes;
  IF v_gift THEN
    v_cover := v_base;
    v_deduct := g.balance_cents;
  ELSE
    v_cover := LEAST(g.balance_cents, v_base);
    v_deduct := v_cover;
  END IF;

  IF p_apply THEN
    UPDATE public.spa_appointments SET
      payment_method = 'gift_card',
      amount_paid = 0,
      covered_checkout = jsonb_build_object('service_amount', v_cover/100.0, 'amount_paid', 0, 'payment_method', NULL,
        'gift_card_code', g.code, 'gift_card_amount', v_cover/100.0, 'gift_card_value', v_deduct/100.0,
        'massage_gift', v_gift, 'applied_by_staff', auth.uid()),
      staff_notes = trim(both E'\n' from coalesce(staff_notes, '') || E'\n' || '[Paid with gift card ' || g.code || ']'),
      updated_at = now()
    WHERE id = ap.id;

    UPDATE public.gift_cards SET balance_cents = g.balance_cents - v_deduct,
      status = CASE WHEN g.balance_cents - v_deduct = 0 THEN 'redeemed' ELSE status END,
      first_redeemed_at = coalesce(first_redeemed_at, now()), updated_at = now()
    WHERE id = g.id;

    INSERT INTO public.gift_card_redemptions(gift_card_id, amount_cents, balance_after_cents, applied_to_type, applied_to_id, redeemed_by_user_id, notes)
    VALUES (g.id, v_deduct, g.balance_cents - v_deduct, 'spa_appointment', ap.id, auth.uid(),
      'Front desk spa checkout: ' || coalesce(ap.service_name, 'spa service') || CASE WHEN v_gift THEN ' (massage gift covers the full treatment)' ELSE '' END);
  END IF;

  RETURN jsonb_build_object('ok', true, 'applied', p_apply, 'code', g.code, 'massage_gift', v_gift,
    'service_price', v_base/100.0, 'covered', v_cover/100.0, 'still_due', (v_base - v_cover)/100.0,
    'balance_after', (g.balance_cents - v_deduct)/100.0, 'recipient_name', g.recipient_name);
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_mark_pay_period_paid(_period_id uuid, _note text DEFAULT NULL::text)
 RETURNS instructor_pay_periods
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE p public.instructor_pay_periods;
BEGIN
  IF NOT public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager']::app_role[]) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  SELECT * INTO p FROM public.instructor_pay_periods WHERE id = _period_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pay period not found';
  END IF;
  IF p.status = 'paid' THEN
    RAISE EXCEPTION 'This pay period is already marked paid. Reopen it first to change the paid date or note.';
  END IF;
  PERFORM public.refresh_instructor_pay_period(_period_id);
  UPDATE public.instructor_pay_periods
     SET status = 'paid', paid_at = now(), paid_by = auth.uid(),
         payment_note = COALESCE(_note, payment_note), updated_at = now()
   WHERE id = _period_id
  RETURNING * INTO p;
  RETURN p;
END;
$function$;

CREATE OR REPLACE FUNCTION public.log_amenity_usage_activity()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Points are given once per amenity per day, even if a visit is removed and logged again.
  IF EXISTS (
    SELECT 1 FROM public.member_activities a
     WHERE a.member_id = NEW.member_id
       AND a.activity_type = 'spa_service'
       AND a.activity_data->>'source' = 'amenity_log'
       AND a.activity_data->>'amenity_type' = NEW.amenity_type::text
       AND ((a.activity_data->>'used_at')::timestamptz AT TIME ZONE 'America/Detroit')::date
           = (NEW.used_at AT TIME ZONE 'America/Detroit')::date
  ) THEN
    RETURN NEW;
  END IF;
  INSERT INTO public.member_activities (
    member_id, activity_type, activity_data, points_earned
  ) VALUES (
    NEW.member_id,
    'spa_service',
    jsonb_build_object(
      'amenity_log_id', NEW.id,
      'amenity_type', NEW.amenity_type::text,
      'duration_minutes', NEW.duration_minutes,
      'used_at', NEW.used_at,
      'source', 'amenity_log'
    ),
    3
  );
  RETURN NEW;
END;
$function$;
