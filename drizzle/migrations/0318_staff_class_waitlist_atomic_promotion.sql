-- Staff promotion is one locked transaction, not several browser table writes.
CREATE OR REPLACE FUNCTION public.staff_promote_class_waitlist(
 p_waitlist_id uuid, p_method text, p_pass_id uuid DEFAULT NULL,
 p_credit_id uuid DEFAULT NULL, p_payment_intent_id text DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE w class_waitlist%ROWTYPE; s class_sessions%ROWTYPE; b uuid; m uuid;
 result jsonb; credit_id uuid; charge manual_charges%ROWTYPE; amount_cents integer;
BEGIN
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

CREATE OR REPLACE FUNCTION public.staff_remove_class_waitlist(p_waitlist_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE w class_waitlist%ROWTYPE;
BEGIN
 IF auth.uid() IS NULL OR NOT has_any_role(auth.uid(),ARRAY['super_admin','admin','manager','front_desk']::app_role[]) THEN RAISE EXCEPTION 'Staff access required'; END IF;
 SELECT * INTO w FROM class_waitlist WHERE id=p_waitlist_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Waitlist entry not found'; END IF;
 IF w.status='expired' THEN RETURN jsonb_build_object('success',true); END IF;
 IF w.status NOT IN ('waiting','notified') THEN RAISE EXCEPTION 'This person is no longer on the waitlist'; END IF;
 PERFORM refund_waitlist_hold(w.id);
 UPDATE class_waitlist SET status='expired',claim_expires_at=NULL,updated_at=now() WHERE id=w.id;
 RETURN jsonb_build_object('success',true);
END $$;
REVOKE ALL ON FUNCTION public.staff_remove_class_waitlist(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.staff_remove_class_waitlist(uuid) TO authenticated;
