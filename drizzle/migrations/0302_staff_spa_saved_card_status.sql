CREATE OR REPLACE FUNCTION public.spa_account_matches(p_name text,p_phone text,p_first text,p_last text,p_account_phone text) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT length(regexp_replace(coalesce(p_phone,''),'\D','','g')) >= 10
 AND right(regexp_replace(coalesce(p_phone,''),'\D','','g'),10)=right(regexp_replace(coalesce(p_account_phone,''),'\D','','g'),10)
 AND lower(regexp_replace(trim(coalesce(p_name,'')),'\s+',' ','g'))=lower(regexp_replace(trim(concat_ws(' ',p_first,p_last)),'\s+',' ','g'));
$$;
REVOKE ALL ON FUNCTION public.spa_account_matches(text,text,text,text,text) FROM public,anon,authenticated;
CREATE OR REPLACE FUNCTION public.staff_spa_booking_setup(p_ids uuid[]) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE v_details boolean;
BEGIN
 IF NOT public.has_any_role(auth.uid(),ARRAY['super_admin','admin','manager','front_desk','spa_staff']::public.app_role[]) THEN RAISE EXCEPTION 'Staff access required'; END IF;
 IF coalesce(array_length(p_ids,1),0)>250 THEN RAISE EXCEPTION 'Too many appointments'; END IF;
 v_details:=public.has_any_role(auth.uid(),ARRAY['super_admin','admin','manager','front_desk']::public.app_role[]);
 RETURN coalesce((SELECT jsonb_agg(to_jsonb(s) - 'setup_nudges' || jsonb_build_object(
 'card_brand',CASE WHEN v_details THEN coalesce(m.card_brand,n.card_brand) END,
 'card_last4',CASE WHEN v_details THEN coalesce(m.card_last4,n.card_last4) END,
 'candidates',CASE WHEN v_details AND a.user_id IS NULL THEN coalesce((SELECT jsonb_agg(jsonb_build_object('user_id',pr.user_id,'name',concat_ws(' ',pr.first_name,pr.last_name),'email',pr.email,'card_brand',np.card_brand,'card_last4',np.card_last4)) FROM public.profiles pr LEFT JOIN public.non_member_profiles np ON np.user_id=pr.user_id WHERE public.spa_account_matches(a.guest_name,a.guest_phone,pr.first_name,pr.last_name,pr.phone)), '[]'::jsonb) ELSE '[]'::jsonb END))
 FROM public.spa_setup_status(p_ids) s JOIN public.spa_appointments a ON a.id=s.appointment_id
 LEFT JOIN LATERAL (SELECT mm.card_brand,mm.card_last4 FROM public.members mm WHERE mm.user_id=a.user_id AND mm.card_last4 IS NOT NULL ORDER BY mm.created_at DESC LIMIT 1) m ON true
 LEFT JOIN public.non_member_profiles n ON n.user_id=a.user_id),'[]'::jsonb);
END; $$;
REVOKE ALL ON FUNCTION public.staff_spa_booking_setup(uuid[]) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.staff_spa_booking_setup(uuid[]) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.staff_link_spa_appointment_account(p_appointment_id uuid,p_user_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.spa_appointments; pr public.profiles;
BEGIN
 IF NOT public.has_any_role(auth.uid(),ARRAY['super_admin','admin','manager','front_desk']::public.app_role[]) THEN RAISE EXCEPTION 'Staff access required'; END IF;
 SELECT * INTO a FROM public.spa_appointments WHERE id=p_appointment_id FOR UPDATE;
 IF NOT FOUND OR a.user_id IS NOT NULL THEN RAISE EXCEPTION 'Booking is missing or already linked'; END IF;
 SELECT * INTO pr FROM public.profiles WHERE user_id=p_user_id;
 IF NOT FOUND OR NOT public.spa_account_matches(a.guest_name,a.guest_phone,pr.first_name,pr.last_name,pr.phone) THEN RAISE EXCEPTION 'Name and phone must match'; END IF;
 UPDATE public.spa_appointments SET user_id=p_user_id,guest_email=pr.email WHERE id=p_appointment_id;
 INSERT INTO public.admin_action_log(action_type,action_data,performed_by,can_undo) VALUES('link_spa_account',jsonb_build_object('appointment_id',p_appointment_id,'user_id',p_user_id,'previous_guest_email',a.guest_email),auth.uid(),false);
END; $$;
REVOKE ALL ON FUNCTION public.staff_link_spa_appointment_account(uuid,uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.staff_link_spa_appointment_account(uuid,uuid) TO authenticated,service_role;