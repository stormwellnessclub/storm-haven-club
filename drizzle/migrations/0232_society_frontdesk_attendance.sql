CREATE TABLE public.society_event_check_ins (
 event_id uuid NOT NULL REFERENCES public.events(id),
 person_key text NOT NULL,
 checked_in_at timestamptz,
 checked_in_by uuid,
 PRIMARY KEY(event_id, person_key)
);
GRANT SELECT ON public.society_event_check_ins TO authenticated;
GRANT ALL ON public.society_event_check_ins TO service_role;
ALTER TABLE public.society_event_check_ins ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read Society arrivals" ON public.society_event_check_ins FOR SELECT TO authenticated USING(public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager','front_desk']::public.app_role[]));
CREATE FUNCTION public.staff_society_roster() RETURNS TABLE(user_id uuid, full_name text, email text, phone text, joined_round_key text) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager','front_desk']::public.app_role[]) THEN RAISE EXCEPTION 'Not authorized'; END IF;
 RETURN QUERY SELECT i.user_id,i.full_name,i.email,i.phone,i.joined_round_key FROM public.higher_self_society_interest i;
END; $$;
REVOKE ALL ON FUNCTION public.staff_society_roster() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.staff_society_roster() TO authenticated;
CREATE FUNCTION public.frontdesk_society_check_in(p_event_id uuid, p_person_key text, p_checked_in boolean DEFAULT true) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_round text; v_time timestamptz;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager','front_desk']::public.app_role[]) THEN RETURN jsonb_build_object('success',false,'error','Not authorized'); END IF;
 IF NOT EXISTS(SELECT 1 FROM public.events WHERE id=p_event_id AND status NOT IN ('draft','cancelled')) THEN RETURN jsonb_build_object('success',false,'error','Gathering not available'); END IF;
 SELECT round_key INTO v_round FROM public.society_meeting_rsvps WHERE event_id=p_event_id LIMIT 1;
 IF NOT EXISTS (
  SELECT 1 FROM public.higher_self_society_interest i WHERE coalesce(i.joined_round_key,'round-1')=v_round AND (p_person_key='u:'||i.user_id::text OR (i.user_id IS NULL AND p_person_key='e:'||lower(trim(i.email))))
  UNION ALL SELECT 1 FROM public.society_meeting_rsvps r WHERE r.event_id=p_event_id AND p_person_key='u:'||r.user_id::text
  UNION ALL SELECT 1 FROM public.event_tickets t WHERE t.event_id=p_event_id AND t.status='paid' AND (p_person_key='u:'||t.user_id::text OR p_person_key='e:'||lower(trim(coalesce(t.attendee_email,t.buyer_email))))
 ) THEN RETURN jsonb_build_object('success',false,'error','Person is not on this gathering roster'); END IF;
 INSERT INTO public.society_event_check_ins(event_id,person_key,checked_in_at,checked_in_by) VALUES(p_event_id,p_person_key,CASE WHEN p_checked_in THEN now() ELSE NULL END,auth.uid())
 ON CONFLICT(event_id,person_key) DO UPDATE SET checked_in_at=CASE WHEN p_checked_in THEN coalesce(society_event_check_ins.checked_in_at,now()) ELSE NULL END,checked_in_by=auth.uid()
 RETURNING checked_in_at INTO v_time;
 RETURN jsonb_build_object('success',true,'checked_in_at',v_time);
END; $$;
REVOKE ALL ON FUNCTION public.frontdesk_society_check_in(uuid,text,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.frontdesk_society_check_in(uuid,text,boolean) TO authenticated;