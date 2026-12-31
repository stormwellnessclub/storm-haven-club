-- Owner-approved 24/8/2-hour policy; no payments or messages run in this migration.
ALTER TABLE public.spa_appointments
 ADD COLUMN deposit_cents integer NOT NULL DEFAULT 0 CHECK(deposit_cents>=0),
 ADD COLUMN deposit_payment_intent_id text,
 ADD COLUMN payment_choice text NOT NULL DEFAULT 'full' CHECK(payment_choice IN ('deposit','full'));
ALTER TABLE public.spa_guest_checkouts
 ADD COLUMN deposit_cents integer NOT NULL DEFAULT 0 CHECK(deposit_cents>=0),
 ADD COLUMN payment_choice text NOT NULL DEFAULT 'full' CHECK(payment_choice IN ('deposit','full'));
ALTER TABLE public.spa_cancellation_settlements ADD COLUMN cancellation_fee_cents integer NOT NULL DEFAULT 0 CHECK(cancellation_fee_cents>=0);
ALTER TABLE public.spa_appointments DROP CONSTRAINT spa_appointments_client_change_choice_check;
ALTER TABLE public.spa_appointments ADD CONSTRAINT spa_appointments_client_change_choice_check CHECK(client_change_choice IN ('refund','credit','reschedule','cancel_with_fee'));
ALTER TABLE public.spa_cancellation_settlements DROP CONSTRAINT spa_cancellation_settlements_choice_check;
ALTER TABLE public.spa_cancellation_settlements ADD CONSTRAINT spa_cancellation_settlements_choice_check CHECK(choice IN ('refund','credit','fee_refund'));
CREATE OR REPLACE FUNCTION public.spa_cancellation_exempt(p_name text) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT coalesce(p_name,'') ~* 'red[[:space:]]*light|ice[[:space:]]*bed|dry[[:space:]]*cryo|zero[[:space:]]*body[[:space:]]*cryo'; $$;
CREATE OR REPLACE FUNCTION public.reserve_spa_guest_checkout(p_id uuid, p_intent text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE c public.spa_guest_checkouts; s public.spa_services; a public.spa_service_availability; result uuid;
  v public.mothers_day_vouchers; g public.gift_cards; base_cents integer; card_cents integer; v_member uuid;
  v_service_gift boolean := false; v_deduct integer := 0;
BEGIN
 SELECT * INTO c FROM public.spa_guest_checkouts WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR p_intent IS NULL OR p_intent IS DISTINCT FROM coalesce(c.payment_intent_id, c.setup_intent_id) THEN RAISE EXCEPTION 'Invalid checkout'; END IF;
 IF c.appointment_id IS NOT NULL THEN RETURN c.appointment_id; END IF;
 IF c.expires_at<now() OR c.status<>'pending' THEN RAISE EXCEPTION 'Checkout expired; please choose your time again'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('spa:'||c.appointment_date::text,0));
 SELECT * INTO s FROM public.spa_services WHERE id=c.service_id AND is_active;
 SELECT * INTO a FROM public.spa_service_availability WHERE id=c.availability_id AND is_active;
 -- The treatment must end within the window (same rule as the public time list); cleanup may run past it.
 IF s.id IS NULL OR a.id IS NULL OR a.service_id<>s.id OR (a.starts_on IS NOT NULL AND c.appointment_date<a.starts_on)
 OR (a.specific_date IS NOT NULL AND a.specific_date<>c.appointment_date)
 OR (a.specific_date IS NULL AND a.day_of_week<>extract(dow FROM c.appointment_date))
 OR c.appointment_time<a.start_time OR c.appointment_time+make_interval(mins=>c.duration_minutes)>a.end_time
 OR c.appointment_date<(now() AT TIME ZONE 'America/Detroit')::date THEN RAISE EXCEPTION 'That time is no longer available'; END IF;
 IF EXISTS(SELECT 1 FROM public.spa_appointments b WHERE b.appointment_date=c.appointment_date AND b.status NOT IN ('cancelled','no_show')
 AND ((c.staff_id IS NOT NULL AND b.staff_id=c.staff_id) OR (c.room_id IS NOT NULL AND b.room_id=c.room_id))
 AND b.appointment_time<c.appointment_time+make_interval(mins=>c.duration_minutes+c.cleanup_minutes)
 AND c.appointment_time<b.appointment_time+make_interval(mins=>b.duration_minutes+b.cleanup_minutes)) THEN RAISE EXCEPTION 'That time is already booked'; END IF;

 base_cents := round(coalesce(c.member_price, c.service_price) * 100)::int;
 card_cents := greatest(0, base_cents - c.covered_cents);

 IF c.coupon_kind = 'mothers_day_voucher' THEN
   SELECT * INTO v FROM public.mothers_day_vouchers WHERE upper(code)=upper(c.coupon_code) FOR UPDATE;
   IF NOT FOUND OR v.status<>'active' OR v.expires_at<now() OR v.massage_duration IS DISTINCT FROM c.duration_minutes
     THEN RAISE EXCEPTION 'This voucher can no longer be used'; END IF;
 ELSIF c.coupon_kind = 'gift_card' THEN
   SELECT * INTO g FROM public.gift_cards WHERE upper(code)=upper(c.coupon_code) FOR UPDATE;
   IF NOT FOUND OR g.status IN ('void','pending','scheduled','redeemed') OR (g.expires_at IS NOT NULL AND g.expires_at<now()) OR c.covered_cents<=0
     THEN RAISE EXCEPTION 'This gift card balance changed'; END IF;
   -- A massage gift (unused) pays for the whole listed treatment; the card's full value is used up.
   v_service_gift := g.covers_service_ids IS NOT NULL AND s.id = ANY(g.covers_service_ids)
     AND g.balance_cents = g.amount_cents AND c.duration_minutes = s.duration_minutes;
   IF v_service_gift THEN
     IF c.covered_cents <> base_cents THEN RAISE EXCEPTION 'This gift card balance changed'; END IF;
     v_deduct := g.balance_cents;
   ELSE
     IF g.balance_cents < c.covered_cents THEN RAISE EXCEPTION 'This gift card balance changed'; END IF;
     v_deduct := c.covered_cents;
   END IF;
 END IF;

 v_member := (SELECT id FROM public.members WHERE user_id=c.user_id AND status<>'cancelled' LIMIT 1);
 INSERT INTO public.spa_appointments(user_id,member_id,service_id,service_name,service_category,service_price,member_price,appointment_date,appointment_time,duration_minutes,cleanup_minutes,status,staff_id,room_id,guest_name,guest_email,guest_phone,member_notes,payment_method,payment_intent_id,amount_paid,created_via,deposit_cents,deposit_payment_intent_id,payment_choice,covered_checkout)
 VALUES(c.user_id,v_member,s.id::text,s.name,s.category,c.service_price,c.member_price,c.appointment_date,c.appointment_time,c.duration_minutes,c.cleanup_minutes,'confirmed',c.staff_id,c.room_id,c.guest_name,c.guest_email,c.guest_phone,
   CASE WHEN c.coupon_kind IS NOT NULL THEN trim(both ' ' from coalesce(c.notes,'')||' [Paid with '||CASE WHEN c.coupon_kind='gift_card' THEN 'gift card ' ELSE 'Mother''s Day voucher ' END||c.coupon_code||']') ELSE c.notes END,
   coalesce(c.coupon_kind,'card'),c.payment_intent_id,0,'non_member_portal',0,NULL,c.payment_choice,
   CASE WHEN c.coupon_kind='gift_card' THEN jsonb_build_object('service_amount',base_cents/100.0,'amount_paid',0,'payment_method',NULL,'gift_card_code',c.coupon_code,'gift_card_amount',c.covered_cents/100.0,'gift_card_value',v_deduct/100.0,'massage_gift',v_service_gift,'card_amount',card_cents/100.0)
        WHEN c.coupon_kind='mothers_day_voucher' THEN jsonb_build_object('service_amount',base_cents/100.0,'amount_paid',0,'payment_method',NULL,'voucher_code',c.coupon_code)
        ELSE NULL END)
 RETURNING id INTO result;

 IF c.coupon_kind = 'mothers_day_voucher' THEN
   UPDATE public.mothers_day_vouchers SET status='redeemed', redeemed_at=now(), redeemed_appointment_id=result, redeemed_by_user_id=c.user_id WHERE id=v.id;
 ELSIF c.coupon_kind = 'gift_card' THEN
   UPDATE public.gift_cards SET balance_cents=g.balance_cents-v_deduct,
     status=CASE WHEN g.balance_cents-v_deduct=0 THEN 'redeemed' ELSE status END,
     first_redeemed_at=coalesce(first_redeemed_at,now()), updated_at=now() WHERE id=g.id;
   INSERT INTO public.gift_card_redemptions(gift_card_id,amount_cents,balance_after_cents,applied_to_type,applied_to_id,redeemed_by_user_id,redeemed_by_member_id,notes)
   VALUES(g.id,v_deduct,g.balance_cents-v_deduct,'spa_appointment',result,c.user_id,v_member,
     'Online spa booking: '||s.name||CASE WHEN v_service_gift THEN ' (massage gift covers the full treatment)' ELSE '' END);
 END IF;

 UPDATE public.spa_guest_checkouts SET appointment_id=result,status='reserved' WHERE id=c.id;
 RETURN result;
END $function$;
CREATE OR REPLACE FUNCTION public.request_spa_appointment_change(p_appointment_id uuid,p_choice text,p_note text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.spa_appointments; v_start timestamptz;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Please sign in'; END IF;
 IF p_choice IS NULL OR p_choice NOT IN ('refund','reschedule','credit','cancel_with_fee') THEN RAISE EXCEPTION 'Choose refund, reschedule or spa credit'; END IF;
 IF length(coalesce(p_note,'')) > 1000 THEN RAISE EXCEPTION 'Please keep your note under 1000 characters'; END IF;
 SELECT * INTO a FROM public.spa_appointments WHERE id=p_appointment_id FOR UPDATE;
 IF NOT FOUND OR a.user_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Appointment not found for your account'; END IF;
 IF EXISTS(SELECT 1 FROM public.spa_cancellation_settlements WHERE appointment_id=a.id) THEN RAISE EXCEPTION 'This cancellation already has a payment decision'; END IF;
 IF a.client_change_choice IS NOT NULL AND a.client_change_resolved_at IS NULL THEN
  IF a.client_change_choice=p_choice THEN RETURN jsonb_build_object('success',true,'choice',p_choice,'already_requested',true); END IF;
  RAISE EXCEPTION 'A request is already awaiting staff review';
 END IF;
 IF a.status <> 'confirmed' THEN RAISE EXCEPTION 'Only a confirmed appointment can be changed'; END IF;
 v_start := (a.appointment_date+a.appointment_time) AT TIME ZONE 'America/Detroit';
 IF NOT public.spa_cancellation_exempt(a.service_name) THEN
   IF v_start-now() <= interval '2 hours' THEN RAISE EXCEPTION 'Within 2 hours the $50 fee is forfeited; online changes are closed'; END IF;
   IF v_start-now() < interval '8 hours' AND p_choice<>'reschedule' THEN RAISE EXCEPTION 'Within 8 hours you may reschedule only'; END IF;
   IF v_start-now() < interval '24 hours' AND p_choice IN ('refund','credit') THEN RAISE EXCEPTION 'Within 24 hours choose reschedule or cancellation with the $50 fee'; END IF;
   IF v_start-now() >= interval '24 hours' AND p_choice='cancel_with_fee' THEN RAISE EXCEPTION 'No cancellation fee applies with 24 hours notice'; END IF;
 ELSE
   IF v_start-now() <= interval '24 hours' THEN RAISE EXCEPTION 'These choices require more than 24 hours notice'; END IF;
 END IF;
 IF p_choice='refund' AND (a.payment_intent_id IS NULL OR a.payment_method='no_charge' OR CASE WHEN a.payment_method IN ('credit','gift_card','mothers_day_voucher','spa_package') THEN coalesce((a.covered_checkout->>'amount_paid')::numeric,0) ELSE coalesce(a.amount_paid,0) END<=0) THEN
  RAISE EXCEPTION 'There is no recorded card payment to refund. Choose reschedule or spa credit for coverage review';
 END IF;
 UPDATE public.spa_appointments SET client_change_choice=p_choice,client_change_requested_at=now(),client_change_note=nullif(trim(p_note),''),client_change_resolved_at=NULL,
 status=CASE WHEN p_choice='reschedule' THEN status ELSE 'cancelled' END,
 cancelled_at=CASE WHEN p_choice='reschedule' THEN cancelled_at ELSE now() END,
 cancellation_reason=CASE WHEN p_choice='reschedule' THEN cancellation_reason ELSE 'Cancelled by client; requested '||CASE WHEN p_choice='refund' THEN 'refund minus payment processing fees' WHEN p_choice='cancel_with_fee' THEN '$50 cancellation fee and refund of balance minus processing fees' ELSE 'spa credit' END END,
 updated_at=now() WHERE id=a.id;
 RETURN jsonb_build_object('success',true,'choice',p_choice);
END $$;
REVOKE ALL ON FUNCTION public.request_spa_appointment_change(uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.request_spa_appointment_change(uuid,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.staff_complete_spa_change_request(p_appointment_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.spa_appointments;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_any_role(auth.uid(),ARRAY['super_admin','admin','manager','spa_staff','front_desk']::public.app_role[]) THEN RAISE EXCEPTION 'Staff access required'; END IF;
 SELECT * INTO a FROM public.spa_appointments WHERE id=p_appointment_id FOR UPDATE;
 IF NOT FOUND OR a.client_change_choice IS NULL THEN RAISE EXCEPTION 'Request not found'; END IF;
 IF a.client_change_resolved_at IS NOT NULL THEN RETURN; END IF;
 IF a.client_change_choice IN ('refund','credit','cancel_with_fee') AND (coalesce(a.amount_paid,0)>0 OR coalesce((a.covered_checkout->>'gift_card_amount')::numeric,0)>0 OR a.payment_method='mothers_day_voucher') AND NOT EXISTS(SELECT 1 FROM public.spa_cancellation_settlements WHERE appointment_id=a.id AND status='done') THEN RAISE EXCEPTION 'Complete the payment or coverage decision first'; END IF;
 IF a.client_change_choice='reschedule' THEN RAISE EXCEPTION 'Move the original appointment to complete this request'; END IF;
 UPDATE public.spa_appointments SET client_change_resolved_at=now() WHERE id=a.id;
END $$;
REVOKE ALL ON FUNCTION public.staff_complete_spa_change_request(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.staff_complete_spa_change_request(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.guard_spa_client_change_fields() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
BEGIN
 IF current_user IN ('anon','authenticated') AND
 (NEW.client_change_choice IS DISTINCT FROM OLD.client_change_choice OR NEW.client_change_requested_at IS DISTINCT FROM OLD.client_change_requested_at OR NEW.client_change_note IS DISTINCT FROM OLD.client_change_note OR NEW.client_change_resolved_at IS DISTINCT FROM OLD.client_change_resolved_at) THEN
 RAISE EXCEPTION 'Use the spa change request action'; END IF;
 IF current_user IN ('anon','authenticated') AND auth.uid() IS NOT NULL AND NOT public.has_any_role(auth.uid(),ARRAY['super_admin','admin','manager','spa_staff','front_desk']::public.app_role[]) AND NOT public.spa_cancellation_exempt(OLD.service_name) AND (NEW.status IS DISTINCT FROM OLD.status OR NEW.appointment_date IS DISTINCT FROM OLD.appointment_date OR NEW.appointment_time IS DISTINCT FROM OLD.appointment_time) THEN
 RAISE EXCEPTION 'Use the spa change request action'; END IF;
 IF OLD.client_change_choice='reschedule' AND OLD.client_change_resolved_at IS NULL AND (NEW.appointment_date IS DISTINCT FROM OLD.appointment_date OR NEW.appointment_time IS DISTINCT FROM OLD.appointment_time) THEN NEW.client_change_resolved_at=now(); END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.guard_spa_deposit_fields() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
BEGIN
 IF current_user IN ('anon','authenticated') AND
 ((TG_OP='INSERT' AND (NEW.deposit_cents<>0 OR NEW.deposit_payment_intent_id IS NOT NULL OR NEW.payment_choice<>'full')) OR
 (TG_OP='UPDATE' AND (NEW.deposit_cents IS DISTINCT FROM OLD.deposit_cents OR NEW.deposit_payment_intent_id IS DISTINCT FROM OLD.deposit_payment_intent_id OR NEW.payment_choice IS DISTINCT FROM OLD.payment_choice))) THEN RAISE EXCEPTION 'Appointment holds are recorded only after verified payment'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_spa_deposit_fields BEFORE INSERT OR UPDATE ON public.spa_appointments FOR EACH ROW EXECUTE FUNCTION public.guard_spa_deposit_fields();
CREATE OR REPLACE FUNCTION public.resolve_spa_change_after_settlement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.status='done' AND OLD.status IS DISTINCT FROM 'done' THEN
 UPDATE public.spa_appointments SET client_change_resolved_at=now() WHERE id=NEW.appointment_id AND client_change_choice IN ('refund','credit','cancel_with_fee') AND client_change_resolved_at IS NULL;
 END IF;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.record_spa_policy_charge() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_amount integer; v_paid integer; v_fee integer;
BEGIN
 IF NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;
 IF OLD.status IN ('cancelled','no_show') THEN
  UPDATE public.spa_policy_charges SET status='voided',updated_at=now() WHERE appointment_id=NEW.id AND kind=CASE OLD.status WHEN 'cancelled' THEN 'late_cancel' ELSE 'no_show' END AND status IN ('owed','failed');
 END IF;
 IF public.spa_cancellation_exempt(NEW.service_name) THEN RETURN NEW; END IF;
 IF NEW.status NOT IN ('cancelled','no_show') THEN RETURN NEW; END IF;
 IF NEW.status='cancelled' AND (NEW.client_change_choice IS DISTINCT FROM 'cancel_with_fee' OR ((NEW.appointment_date+NEW.appointment_time) AT TIME ZONE 'America/Detroit') - coalesce(NEW.cancelled_at,now()) >= interval '24 hours') THEN RETURN NEW; END IF;
 v_paid:=CASE WHEN NEW.payment_method IN ('credit','gift_card','mothers_day_voucher','spa_package') THEN round(coalesce((NEW.covered_checkout->>'amount_paid')::numeric,0)*100)::integer WHEN NEW.payment_intent_id IS NOT NULL OR NEW.payment_method IN ('cash','check','other') THEN round(coalesce(NEW.amount_paid,0)*100)::integer ELSE 0 END;
 v_fee:=5000;
 v_amount:=greatest(v_fee-v_paid,0);
 IF v_amount>0 AND NEW.payment_method<>'no_charge' THEN
  INSERT INTO public.spa_policy_charges(appointment_id,kind,user_id,member_id,amount_cents)
  VALUES(NEW.id,CASE NEW.status WHEN 'cancelled' THEN 'late_cancel' ELSE 'no_show' END,NEW.user_id,NEW.member_id,v_amount)
  ON CONFLICT(appointment_id,kind) DO UPDATE SET status='owed',amount_cents=excluded.amount_cents,updated_at=now() WHERE spa_policy_charges.status='voided';
 END IF;
 IF NEW.status='no_show' THEN
  UPDATE public.spa_appointments SET client_change_choice='cancel_with_fee',client_change_requested_at=now(),client_change_resolved_at=NULL WHERE id=NEW.id;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.finish_spa_cancellation_settlement(p_settlement_id uuid, p_credit_cents integer, p_stripe_refund_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  v_gift_cents := round(coalesce((a.covered_checkout->>'gift_card_value')::numeric,(a.covered_checkout->>'gift_card_amount')::numeric, 0) * 100)::integer;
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
    SELECT nullif(trim(concat_ws(' ', p.first_name, p.last_name)), ''), p.email
      INTO v_name, v_email FROM public.profiles p WHERE p.user_id = a.user_id LIMIT 1;
    v_email := coalesce(nullif(v_email, ''), a.guest_email);
    v_code := 'STORM-' || upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 4));
    INSERT INTO public.gift_cards (code, amount_cents, balance_cents, recipient_name, recipient_email, payment_method, purchase_source,
      status, issued_by, notes, service_label, member_only_user_id, purchaser_user_id, delivered_at)
    VALUES (v_code, p_credit_cents, p_credit_cents, coalesce(v_name, 'Spa client'), coalesce(v_email, ''), 'comp', 'admin',
      'active', s.decided_by, format('Spa credit from cancelled %s on %s (kept on file instead of a refund)', a.service_name, a.appointment_date),
      'Spa credit', a.user_id, a.user_id, now())
    RETURNING id INTO v_card_id;
  END IF;

  IF a.payment_method='mothers_day_voucher' THEN
    UPDATE public.mothers_day_vouchers SET status='active',redeemed_at=NULL,redeemed_appointment_id=NULL,redeemed_by_user_id=NULL WHERE redeemed_appointment_id=a.id;
  END IF;
  UPDATE public.spa_cancellation_settlements
     SET status = 'done', credit_cents = CASE WHEN choice = 'credit' THEN coalesce(p_credit_cents, 0) ELSE 0 END,
         credit_gift_card_id = v_card_id, gift_card_restored_cents = v_gift_cents,
         stripe_refund_id = p_stripe_refund_id, updated_at = now()
   WHERE id = s.id;
  RETURN jsonb_build_object('credit_code', v_code, 'gift_card_restored_cents', v_gift_cents);
END $function$;
CREATE OR REPLACE FUNCTION public.enforce_spa_client_package_use()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE p public.spa_client_packages; v_key text; v_used integer;
BEGIN
  IF NEW.client_package_id IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE'
     AND NEW.client_package_id IS NOT DISTINCT FROM OLD.client_package_id
     AND NEW.appointment_date IS NOT DISTINCT FROM OLD.appointment_date
     AND NOT (OLD.status = 'cancelled' AND NEW.status NOT IN ('cancelled','no_show')) THEN
    RETURN NEW;
  END IF;
  SELECT * INTO p FROM public.spa_client_packages WHERE id = NEW.client_package_id FOR UPDATE;
  IF NOT FOUND OR p.status <> 'active' THEN RAISE EXCEPTION 'This treatment series is no longer active.'; END IF;
  IF p.user_id IS DISTINCT FROM NEW.user_id THEN RAISE EXCEPTION 'This treatment series belongs to another client.'; END IF;
  SELECT service_key INTO v_key FROM public.spa_services WHERE id::text = NEW.service_id;
  IF v_key IS DISTINCT FROM p.service_key THEN RAISE EXCEPTION 'This treatment series is for a different treatment.'; END IF;
  IF p.expires_on IS NOT NULL AND NEW.appointment_date > p.expires_on THEN
    RAISE EXCEPTION 'This treatment series expires on %. Please choose a date on or before then.', to_char(p.expires_on, 'FMMonth FMDD, YYYY');
  END IF;
  IF NEW.status NOT IN ('cancelled','no_show') THEN
    SELECT count(*) INTO v_used FROM public.spa_appointments
      WHERE client_package_id = p.id AND status NOT IN ('cancelled','no_show') AND id <> NEW.id;
    IF v_used >= p.sessions_total THEN RAISE EXCEPTION 'There are no sessions left in this treatment series.'; END IF;
  END IF;
  RETURN NEW;
END $function$;
CREATE OR REPLACE FUNCTION public.admin_spa_client_packages(p_service_key text DEFAULT NULL::text)
 RETURNS TABLE(id uuid, user_id uuid, client_name text, client_email text, package_name text, service_key text, sessions_total integer, sessions_used integer, price_paid_cents integer, purchased_at timestamptz, expires_on date, status text, next_appointment date)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT cp.id,cp.user_id,NULLIF(trim(COALESCE(pr.first_name,'')||' '||COALESCE(pr.last_name,'')),''),pr.email,cp.package_name,cp.service_key,cp.sessions_total,
 (SELECT count(*)::int FROM public.spa_appointments a WHERE a.client_package_id=cp.id AND a.status NOT IN ('cancelled','no_show')),
 cp.price_paid_cents,cp.purchased_at,cp.expires_on,cp.status,
 (SELECT min(a.appointment_date) FROM public.spa_appointments a WHERE a.client_package_id=cp.id AND a.status='confirmed' AND a.appointment_date >= (now() AT TIME ZONE 'America/Detroit')::date)
 FROM public.spa_client_packages cp LEFT JOIN public.profiles pr ON pr.user_id=cp.user_id
 WHERE public.has_any_role(auth.uid(),ARRAY['super_admin','admin','manager','spa_staff','front_desk']::public.app_role[]) AND (p_service_key IS NULL OR cp.service_key=p_service_key)
 ORDER BY cp.purchased_at DESC $$;
