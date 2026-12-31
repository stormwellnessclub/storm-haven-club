-- One durable attempt per waitlist entry; only the server can write payment outcomes.
CREATE TABLE public.class_waitlist_card_attempts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 waitlist_id uuid NOT NULL UNIQUE REFERENCES public.class_waitlist(id),
 session_id uuid NOT NULL REFERENCES public.class_sessions(id), user_id uuid NOT NULL,
 staff_id uuid NOT NULL, amount_cents integer NOT NULL CHECK(amount_cents>0),
 state text NOT NULL DEFAULT 'reserved' CHECK(state IN ('reserved','processing','finalizing','recovery','completed','refunded','failed')),
 payment_intent_id text UNIQUE, booking_id uuid REFERENCES public.class_bookings(id),
 refund_id text, error text, lease_token uuid, lease_until timestamptz, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.class_waitlist_card_attempts TO authenticated;
GRANT ALL ON public.class_waitlist_card_attempts TO service_role;
ALTER TABLE public.class_waitlist_card_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY staff_read ON public.class_waitlist_card_attempts FOR SELECT TO authenticated
 USING(public.has_any_role(auth.uid(),ARRAY['super_admin','admin','manager','front_desk']::public.app_role[]));
CREATE INDEX class_waitlist_card_session_idx ON public.class_waitlist_card_attempts(session_id,state);
CREATE INDEX class_waitlist_card_user_idx ON public.class_waitlist_card_attempts(user_id);
CREATE INDEX class_waitlist_card_staff_idx ON public.class_waitlist_card_attempts(staff_id);
CREATE INDEX class_waitlist_card_booking_idx ON public.class_waitlist_card_attempts(booking_id);

CREATE FUNCTION public.reserve_class_waitlist_card(p_waitlist_id uuid,p_rate text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE w public.class_waitlist; s public.class_sessions; a public.class_waitlist_card_attempts; b uuid; m uuid; price integer; holds integer;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_any_role(auth.uid(),ARRAY['super_admin','admin','manager','front_desk']::public.app_role[]) THEN RAISE EXCEPTION 'Staff access required'; END IF;
 SELECT session_id INTO b FROM public.class_waitlist WHERE id=p_waitlist_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Waitlist entry not found'; END IF;
 SELECT * INTO s FROM public.class_sessions WHERE id=b FOR UPDATE;
 SELECT * INTO w FROM public.class_waitlist WHERE id=p_waitlist_id FOR UPDATE;
 SELECT * INTO a FROM public.class_waitlist_card_attempts WHERE waitlist_id=w.id;
 IF FOUND THEN RETURN to_jsonb(a); END IF;
 SELECT id INTO b FROM public.class_bookings WHERE session_id=w.session_id AND user_id=w.user_id AND status='confirmed';
 IF b IS NOT NULL THEN
  PERFORM public.refund_waitlist_hold(w.id);
  UPDATE public.class_waitlist SET status='claimed',claimed_at=now(),updated_at=now(),claim_expires_at=NULL WHERE id=w.id;
  RETURN jsonb_build_object('state','completed','booking_id',b,'already_existed',true,'amount_cents',0);
 END IF;
 IF w.status NOT IN ('waiting','notified') THEN RAISE EXCEPTION 'This person is no longer on the waitlist'; END IF;
 IF s.is_cancelled THEN RAISE EXCEPTION 'This class has been cancelled'; END IF;
 IF public.is_email_blocked((SELECT email FROM auth.users WHERE id=w.user_id)) THEN RAISE EXCEPTION 'This account is blocked'; END IF;
 SELECT id INTO m FROM public.members WHERE user_id=w.user_id AND status='active' LIMIT 1;
 IF p_rate IS NULL OR p_rate NOT IN ('member','nonmember') THEN RAISE EXCEPTION 'Invalid class rate'; END IF;
 IF NOT coalesce(s.is_fundraiser,false) AND p_rate='member' AND m IS NULL THEN RAISE EXCEPTION 'Member rate requires an active membership; select Non-Member'; END IF;
 SELECT count(*) INTO holds FROM public.class_waitlist_card_attempts WHERE session_id=s.id AND state IN ('reserved','processing');
 IF s.current_enrollment+holds>=s.max_capacity THEN RAISE EXCEPTION 'Class is full'; END IF;
 price:=CASE WHEN s.is_fundraiser THEN coalesce(s.override_price_cents,4000) WHEN m IS NOT NULL THEN 2500 ELSE 3500 END;
 INSERT INTO public.class_waitlist_card_attempts(waitlist_id,session_id,user_id,staff_id,amount_cents)
 VALUES(w.id,w.session_id,w.user_id,auth.uid(),price) RETURNING * INTO a;
 PERFORM public.arm_class_waitlist_card_recovery(a.id,now()+interval '5 minutes');
 RETURN to_jsonb(a);
END $$;
REVOKE ALL ON FUNCTION public.reserve_class_waitlist_card(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_class_waitlist_card(uuid,text) TO authenticated;

-- Every booking path respects a reserved seat, not only waitlist promotion.
CREATE FUNCTION public.guard_class_card_reserved_seats() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.class_sessions; holds integer;
BEGIN
 IF NEW.status<>'confirmed' OR (TG_OP='UPDATE' AND OLD.status='confirmed' AND OLD.session_id=NEW.session_id) THEN RETURN NEW; END IF;
 SELECT * INTO s FROM public.class_sessions WHERE id=NEW.session_id FOR UPDATE;
 SELECT count(*) INTO holds FROM public.class_waitlist_card_attempts WHERE session_id=s.id AND state IN ('reserved','processing');
 IF holds>0 AND s.current_enrollment+holds>=s.max_capacity THEN RAISE EXCEPTION 'Class is full; a card promotion has reserved the remaining seat'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_class_card_reserved_seats BEFORE INSERT OR UPDATE OF status,session_id ON public.class_bookings
 FOR EACH ROW EXECUTE FUNCTION public.guard_class_card_reserved_seats();
REVOKE ALL ON FUNCTION public.guard_class_card_reserved_seats() FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.claim_class_waitlist_card(p_id uuid,p_recover boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.class_waitlist_card_attempts; sid uuid;
BEGIN
 SELECT session_id INTO sid FROM public.class_waitlist_card_attempts WHERE id=p_id;
 PERFORM 1 FROM public.class_sessions WHERE id=sid FOR UPDATE;
 SELECT * INTO a FROM public.class_waitlist_card_attempts WHERE id=p_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Promotion attempt not found'; END IF;
 IF a.state IN ('completed','refunded','failed') THEN RETURN to_jsonb(a)||jsonb_build_object('acquired',false); END IF;
 IF a.lease_until>now() THEN RETURN to_jsonb(a)||jsonb_build_object('acquired',false); END IF;
 UPDATE public.class_waitlist_card_attempts SET state=CASE WHEN p_recover OR a.state='recovery' THEN 'recovery' ELSE 'processing' END,
 lease_token=gen_random_uuid(),lease_until=now()+interval '2 minutes',updated_at=now() WHERE id=a.id RETURNING * INTO a;
 PERFORM public.arm_class_waitlist_card_recovery(a.id,now()+interval '5 minutes');
 RETURN to_jsonb(a)||jsonb_build_object('acquired',true);
END $$;
REVOKE ALL ON FUNCTION public.claim_class_waitlist_card(uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_class_waitlist_card(uuid,boolean) TO service_role;

CREATE FUNCTION public.finish_class_waitlist_card(p_id uuid,p_payment_intent_id text,p_lease_token uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.class_waitlist_card_attempts; s public.class_sessions; w public.class_waitlist; c public.manual_charges; b uuid; m uuid; sid uuid;
BEGIN
 SELECT session_id INTO sid FROM public.class_waitlist_card_attempts WHERE id=p_id;
 SELECT * INTO s FROM public.class_sessions WHERE id=sid FOR UPDATE;
 SELECT * INTO a FROM public.class_waitlist_card_attempts WHERE id=p_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Promotion attempt not found'; END IF;
 IF a.state='completed' THEN RETURN jsonb_build_object('success',true,'booking_id',a.booking_id,'already_existed',true,'amount_cents',a.amount_cents); END IF;
 IF a.lease_token IS DISTINCT FROM p_lease_token OR a.state<>'processing' OR a.payment_intent_id IS DISTINCT FROM p_payment_intent_id THEN RAISE EXCEPTION 'Promotion payment is being recovered; do not charge again'; END IF;
 SELECT * INTO w FROM public.class_waitlist WHERE id=a.waitlist_id FOR UPDATE;
 IF w.status NOT IN ('waiting','notified') THEN RAISE EXCEPTION 'This person is no longer on the waitlist'; END IF;
 IF EXISTS(SELECT 1 FROM public.class_bookings WHERE session_id=s.id AND user_id=a.user_id AND status='confirmed') THEN RAISE EXCEPTION 'A booking already exists; recover the unused card payment'; END IF;
 IF s.is_cancelled THEN RAISE EXCEPTION 'This class has been cancelled'; END IF;
 IF s.current_enrollment>=s.max_capacity THEN RAISE EXCEPTION 'Class is full'; END IF;
 IF public.is_email_blocked((SELECT email FROM auth.users WHERE id=a.user_id)) THEN RAISE EXCEPTION 'This account is blocked'; END IF;
 SELECT * INTO c FROM public.manual_charges WHERE stripe_payment_intent_id=p_payment_intent_id AND user_id=a.user_id AND status='succeeded' FOR UPDATE;
 IF NOT FOUND OR c.amount<a.amount_cents OR c.metadata->>'class_card_attempt_id' IS DISTINCT FROM a.id::text THEN RAISE EXCEPTION 'Verified promotion payment not found'; END IF;
 IF c.metadata->>'class_booking_id' IS NOT NULL THEN RAISE EXCEPTION 'Payment already attached to a booking'; END IF;
 SELECT id INTO m FROM public.members WHERE user_id=a.user_id AND status='active' LIMIT 1;
 IF NOT coalesce(s.is_fundraiser,false) AND a.amount_cents=2500 AND m IS NULL THEN RAISE EXCEPTION 'Membership changed; recover this payment'; END IF;
 UPDATE public.class_waitlist_card_attempts SET state='finalizing' WHERE id=a.id;
 PERFORM public.refund_waitlist_hold(w.id);
 INSERT INTO public.class_bookings(session_id,user_id,member_id,status,payment_method,amount_paid,booked_at)
 VALUES(s.id,a.user_id,m,'confirmed',CASE WHEN s.is_fundraiser THEN 'fundraiser' ELSE 'walk_in' END,a.amount_cents,now()) RETURNING id INTO b;
 UPDATE public.manual_charges SET metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object('class_booking_id',b,'class_waitlist_id',w.id) WHERE id=c.id;
 UPDATE public.class_waitlist SET status='claimed',claimed_at=now(),updated_at=now(),claim_expires_at=NULL WHERE id=w.id;
 UPDATE public.class_waitlist_card_attempts SET state='completed',booking_id=b,lease_until=NULL,error=NULL,updated_at=now() WHERE id=a.id;
 RETURN jsonb_build_object('success',true,'booking_id',b,'already_existed',false,'amount_cents',a.amount_cents);
END $$;
REVOKE ALL ON FUNCTION public.finish_class_waitlist_card(uuid,text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.finish_class_waitlist_card(uuid,text,uuid) TO service_role;

-- Retire the unsafe card branch while preserving pass, credit and comp behavior.
-- Staff promotion is one locked transaction, not several browser table writes.
CREATE OR REPLACE FUNCTION public.staff_promote_class_waitlist(
 p_waitlist_id uuid, p_method text, p_pass_id uuid DEFAULT NULL,
 p_credit_id uuid DEFAULT NULL, p_payment_intent_id text DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE w class_waitlist%ROWTYPE; s class_sessions%ROWTYPE; b uuid; m uuid;
 result jsonb; credit_id uuid; charge manual_charges%ROWTYPE; amount_cents integer;
BEGIN
 IF p_method='dropin' THEN RAISE EXCEPTION 'Use the updated staff page for safe card promotion; no booking saved'; END IF;
 IF auth.uid() IS NULL OR NOT has_any_role(auth.uid(),ARRAY['super_admin','admin','manager','front_desk']::app_role[]) THEN
  RAISE EXCEPTION 'Staff access required';
 END IF;
 -- Same lock order as booking: session first, then its waitlist entry.
 SELECT session_id INTO b FROM class_waitlist WHERE id=p_waitlist_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Waitlist entry not found'; END IF;
 SELECT * INTO s FROM class_sessions WHERE id=b FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Class session not found'; END IF;
 SELECT * INTO w FROM class_waitlist WHERE id=p_waitlist_id FOR UPDATE;
 SELECT id INTO b FROM class_bookings WHERE session_id=w.session_id AND user_id=w.user_id AND status='confirmed';
 IF w.status='claimed' AND b IS NOT NULL THEN
  RETURN jsonb_build_object('success',true,'booking_id',b,'already_existed',true);
 END IF;
 IF w.status NOT IN ('waiting','notified') THEN RAISE EXCEPTION 'This person is no longer on the waitlist'; END IF;
 -- Reconcile a previous saved booking without consuming a second payment.
 IF b IS NOT NULL THEN
  PERFORM refund_waitlist_hold(w.id);
  UPDATE class_waitlist SET status='claimed',claimed_at=now(),claim_expires_at=NULL,updated_at=now() WHERE id=w.id;
  RETURN jsonb_build_object('success',true,'booking_id',b,'already_existed',true);
 END IF;
 IF s.is_cancelled THEN RAISE EXCEPTION 'This class has been cancelled'; END IF;
 IF s.current_enrollment>=s.max_capacity THEN RAISE EXCEPTION 'Class is full'; END IF;
 IF p_method IS NULL OR p_method NOT IN ('credits','pass','comp','dropin') THEN RAISE EXCEPTION 'Unsupported payment method for promotion'; END IF;
 IF is_email_blocked((SELECT email FROM auth.users WHERE id=w.user_id)) THEN RAISE EXCEPTION 'This account is blocked'; END IF;
 PERFORM refund_waitlist_hold(w.id);
 IF p_method IN ('credits','pass') THEN
  credit_id:=p_credit_id;
  IF p_method='credits' AND credit_id IS NULL THEN
   SELECT c.id INTO credit_id FROM member_credits c JOIN members mem ON mem.id=c.member_id
   WHERE mem.user_id=w.user_id AND c.credit_type='class' AND c.credits_remaining>0 AND c.expires_at>now()
   ORDER BY c.expires_at,c.id LIMIT 1;
  END IF;
  result:=create_atomic_class_booking(w.session_id,w.user_id,p_method,credit_id,p_pass_id);
  IF NOT coalesce((result->>'success')::boolean,false) OR result->>'booking_id' IS NULL THEN
   RAISE EXCEPTION '%',coalesce(result->>'error','Could not save the class booking');
  END IF;
  b:=(result->>'booking_id')::uuid;
 ELSE
  SELECT id INTO m FROM members WHERE user_id=w.user_id AND status='active';
  amount_cents:=0;
  IF p_method='dropin' THEN
   SELECT * INTO charge FROM manual_charges WHERE stripe_payment_intent_id=p_payment_intent_id AND user_id=w.user_id AND status='succeeded' FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'No successful card payment found; do not charge again until the payment is checked'; END IF;
   IF charge.metadata->>'class_waitlist_id' IS NOT NULL AND charge.metadata->>'class_waitlist_id'<>w.id::text THEN
    RAISE EXCEPTION 'This payment was already used for another booking';
   END IF;
   amount_cents:=CASE WHEN s.is_fundraiser THEN coalesce(s.override_price_cents,4000) WHEN m IS NOT NULL THEN 2500 ELSE 3000 END;
   IF charge.amount<amount_cents THEN RAISE EXCEPTION 'Card payment does not cover this class'; END IF;
  END IF;
  INSERT INTO class_bookings(session_id,user_id,member_id,status,payment_method,amount_paid,booked_at)
  VALUES(w.session_id,w.user_id,m,'confirmed',CASE WHEN p_method='comp' THEN 'comp' WHEN s.is_fundraiser THEN 'fundraiser' ELSE 'walk_in' END,amount_cents,now()) RETURNING id INTO b;
  IF p_method='dropin' THEN
   UPDATE manual_charges SET metadata=coalesce(metadata,'{}'::jsonb)||jsonb_build_object('class_waitlist_id',w.id,'class_booking_id',b) WHERE id=charge.id;
  END IF;
 END IF;
 UPDATE class_waitlist SET status='claimed',claimed_at=now(),claim_expires_at=NULL,updated_at=now() WHERE id=w.id;
 RETURN jsonb_build_object('success',true,'booking_id',b,'already_existed',false);
END $$;
REVOKE ALL ON FUNCTION public.staff_promote_class_waitlist(uuid,text,uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.staff_promote_class_waitlist(uuid,text,uuid,uuid,text) TO authenticated;


-- The timer is SQL-only. A row-change webhook wakes recovery, never a polling HTTP job.
CREATE FUNCTION public.expire_class_waitlist_card(p_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.class_waitlist_card_attempts; sid uuid;
BEGIN
 SELECT session_id INTO sid FROM public.class_waitlist_card_attempts WHERE id=p_id;
 PERFORM 1 FROM public.class_sessions WHERE id=sid FOR UPDATE;
 SELECT * INTO a FROM public.class_waitlist_card_attempts WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR a.state IN ('completed','refunded','failed') THEN RETURN; END IF;
 IF a.lease_until>now() THEN
  PERFORM public.arm_class_waitlist_card_recovery(a.id,a.lease_until+interval '2 minutes'); RETURN;
 END IF;
 UPDATE public.class_waitlist_card_attempts SET state='recovery',lease_until=NULL,lease_token=NULL,updated_at=now() WHERE id=a.id;
END $$;
REVOKE ALL ON FUNCTION public.expire_class_waitlist_card(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.expire_class_waitlist_card(uuid) TO service_role;
CREATE FUNCTION public.wake_class_waitlist_card_recovery() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.state='recovery' AND NEW.lease_until IS NULL THEN
  PERFORM net.http_post(url:='https://cqzmrdzwgsujgbjqpoxh.supabase.co/functions/v1/class-waitlist-promote',headers:=jsonb_build_object('Content-Type','application/json','x-internal-token',public.internal_task_token()),body:=jsonb_build_object('action','recover','attemptId',NEW.id),timeout_milliseconds:=60000);
  PERFORM public.arm_class_waitlist_card_recovery(NEW.id,now()+interval '1 hour');
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.wake_class_waitlist_card_recovery() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER wake_class_waitlist_card_recovery AFTER UPDATE ON public.class_waitlist_card_attempts FOR EACH ROW EXECUTE FUNCTION public.wake_class_waitlist_card_recovery();
