-- Preserve failed/refunded attempts and their Stripe references. Only an explicit staff
-- promotion can start a new attempt; recovery never creates a second payment.
CREATE UNIQUE INDEX class_waitlist_card_one_live_attempt
 ON public.class_waitlist_card_attempts(waitlist_id)
 WHERE state NOT IN ('failed','refunded');
ALTER TABLE public.class_waitlist_card_attempts
 DROP CONSTRAINT class_waitlist_card_attempts_waitlist_id_key;
CREATE INDEX class_waitlist_card_history_idx
 ON public.class_waitlist_card_attempts(waitlist_id,created_at DESC,id DESC);

CREATE OR REPLACE FUNCTION public.reserve_class_waitlist_card(p_waitlist_id uuid,p_rate text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE w public.class_waitlist; s public.class_sessions; a public.class_waitlist_card_attempts; b uuid; m uuid; price integer; holds integer;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_any_role(auth.uid(),ARRAY['super_admin','admin','manager','front_desk']::public.app_role[]) THEN RAISE EXCEPTION 'Staff access required'; END IF;
 SELECT session_id INTO b FROM public.class_waitlist WHERE id=p_waitlist_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Waitlist entry not found'; END IF;
 SELECT * INTO s FROM public.class_sessions WHERE id=b FOR UPDATE;
 SELECT * INTO w FROM public.class_waitlist WHERE id=p_waitlist_id FOR UPDATE;
 SELECT * INTO a FROM public.class_waitlist_card_attempts WHERE waitlist_id=w.id AND state NOT IN ('failed','refunded');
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

