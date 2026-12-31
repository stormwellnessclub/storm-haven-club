CREATE OR REPLACE FUNCTION public.request_spa_appointment_change(p_appointment_id uuid,p_choice text,p_note text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.spa_appointments; v_start timestamptz;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Please sign in'; END IF;
 IF p_choice IS NULL OR p_choice NOT IN ('refund','reschedule','credit') THEN RAISE EXCEPTION 'Choose refund, reschedule or spa credit'; END IF;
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
 IF v_start-now() <= interval '24 hours' THEN RAISE EXCEPTION 'These choices require more than 24 hours notice'; END IF;
 IF p_choice='refund' AND (a.payment_intent_id IS NULL OR a.payment_method='no_charge' OR CASE WHEN a.payment_method IN ('credit','gift_card','mothers_day_voucher','spa_package') THEN coalesce((a.covered_checkout->>'amount_paid')::numeric,0) ELSE coalesce(a.amount_paid,0) END<=0) THEN
  RAISE EXCEPTION 'There is no recorded card payment to refund. Choose reschedule or spa credit for coverage review';
 END IF;
 UPDATE public.spa_appointments SET client_change_choice=p_choice,client_change_requested_at=now(),client_change_note=nullif(trim(p_note),''),client_change_resolved_at=NULL,
 status=CASE WHEN p_choice='reschedule' THEN status ELSE 'cancelled' END,
 cancelled_at=CASE WHEN p_choice='reschedule' THEN cancelled_at ELSE now() END,
 cancellation_reason=CASE WHEN p_choice='reschedule' THEN cancellation_reason ELSE 'Cancelled by client; requested '||CASE WHEN p_choice='refund' THEN 'refund minus payment processing fees' ELSE 'spa credit' END END,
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
 IF a.client_change_choice IN ('refund','credit') AND (coalesce(a.amount_paid,0)>0 OR coalesce((a.covered_checkout->>'gift_card_amount')::numeric,0)>0 OR a.payment_method='mothers_day_voucher') AND NOT EXISTS(SELECT 1 FROM public.spa_cancellation_settlements WHERE appointment_id=a.id AND status='done') THEN RAISE EXCEPTION 'Complete the payment or coverage decision first'; END IF;
 IF a.client_change_choice='reschedule' THEN RAISE EXCEPTION 'Move the original appointment to complete this request'; END IF;
 UPDATE public.spa_appointments SET client_change_resolved_at=now() WHERE id=a.id;
END $$;
REVOKE ALL ON FUNCTION public.staff_complete_spa_change_request(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.staff_complete_spa_change_request(uuid) TO authenticated;
