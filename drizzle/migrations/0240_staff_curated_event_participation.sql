CREATE TABLE public.staff_event_participants (user_id uuid PRIMARY KEY, enabled boolean NOT NULL DEFAULT true, granted_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE,DELETE ON public.staff_event_participants TO authenticated;
GRANT ALL ON public.staff_event_participants TO service_role;
ALTER TABLE public.staff_event_participants ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own participation grant or administrator read" ON public.staff_event_participants FOR SELECT TO authenticated USING (user_id=auth.uid() OR public.has_any_role(auth.uid(),ARRAY['admin','super_admin']::public.app_role[]));
CREATE POLICY "Administrators manage participation grants" ON public.staff_event_participants FOR ALL TO authenticated USING (public.has_any_role(auth.uid(),ARRAY['admin','super_admin']::public.app_role[])) WITH CHECK (public.has_any_role(auth.uid(),ARRAY['admin','super_admin']::public.app_role[]));
INSERT INTO public.staff_event_participants(user_id) VALUES ('e9dbad0e-8cde-4b5a-b538-43684be5ef02'),('908f2702-9f75-4f5e-8662-5fe4fe68fc9b');
CREATE FUNCTION public.has_staff_event_access(_uid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT _uid IS NOT NULL AND EXISTS(SELECT 1 FROM public.staff_event_participants WHERE user_id=_uid AND enabled); $$;
REVOKE ALL ON FUNCTION public.has_staff_event_access(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.has_staff_event_access(uuid) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.can_self_join_society_next_round() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT auth.uid() IS NOT NULL AND (public.has_staff_event_access(auth.uid()) OR EXISTS (SELECT 1 FROM public.members m WHERE (m.user_id=auth.uid() OR lower(m.email)=public.current_user_email_lower()) AND m.status IN ('active','frozen','past_due'))); $$;
DO $migration$
DECLARE d text;
BEGIN
 d := pg_get_functiondef('public.is_society_roster_member(uuid)'::regprocedure);
 d := replace(d,'SELECT EXISTS (','SELECT public.has_staff_event_access(_uid) OR EXISTS (');
 EXECUTE d;
 d := pg_get_functiondef('public.submit_higher_self_society_interest(text[],text,text,text,boolean,text)'::regprocedure);
 d := replace(d,'IF m IS NULL THEN RAISE EXCEPTION', $branch$IF m IS NULL AND public.has_staff_event_access(auth.uid()) THEN
 INSERT INTO public.higher_self_society_interest AS h (user_id,full_name,email,membership_type,themes,preferred_rhythm,book_suggestion,book_reason,guest_requested,guest_status,joined_round_key,joined_round_at)
 SELECT p.user_id,trim(p.first_name||' '||p.last_name),p.email,'Staff',coalesce(_themes,'{}'),_preferred_rhythm,left(_book_suggestion,300),left(_book_reason,1000),false,'none','round-2',now() FROM public.profiles p WHERE p.user_id=auth.uid()
 ON CONFLICT(user_id) DO UPDATE SET book_suggestion=excluded.book_suggestion,book_reason=excluded.book_reason,joined_round_key='round-2',joined_round_at=coalesce(h.joined_round_at,now()),updated_at=now();
 RETURN jsonb_build_object('success',true,'guest_allowed',false);
 END IF;
 IF m IS NULL THEN RAISE EXCEPTION$branch$);
 EXECUTE d;
 d := pg_get_functiondef('public.get_event_member_state(text)'::regprocedure);
 d := replace(d,'is_member := _member.id IS NOT NULL;','is_member := _member.id IS NOT NULL OR public.has_staff_event_access(_uid);');
 d := replace(d,'is_eligible := is_member AND public.member_meets_event_eligibility(_member, _event.eligibility, _event.eligible_tiers);','is_eligible := public.has_staff_event_access(_uid) OR (is_member AND public.member_meets_event_eligibility(_member, _event.eligibility, _event.eligible_tiers));');
 EXECUTE d;
 d := pg_get_functiondef('public.reserve_event_seat(text,text)'::regprocedure);
 d := replace(d, 'IF _member.id IS NULL THEN' || chr(10) || '    RETURN jsonb_build_object', 'IF _member.id IS NULL AND NOT public.has_staff_event_access(_uid) THEN' || chr(10) || '    RETURN jsonb_build_object');
 d := replace(d,'IF NOT public.member_meets_event_eligibility(', 'IF NOT public.has_staff_event_access(_uid) AND NOT public.member_meets_event_eligibility(');
 d := replace(d,'  _priority :=', $branch$  IF _member.id IS NULL AND public.has_staff_event_access(_uid) THEN
 SELECT p.first_name,p.last_name,p.email,p.phone INTO _member.first_name,_member.last_name,_member.email,_member.phone FROM public.profiles p WHERE p.user_id=_uid;
 END IF;
 _priority :=$branch$);
 EXECUTE d;
 d := pg_get_functiondef('public.join_event_waitlist(text,text)'::regprocedure);
 d := replace(d,'IF _member.id IS NULL THEN RETURN','IF _member.id IS NULL AND NOT public.has_staff_event_access(_uid) THEN RETURN');
 d := replace(d,'  IF EXISTS (SELECT 1 FROM public.event_waitlist', $branch$  IF _member.id IS NULL AND public.has_staff_event_access(_uid) THEN
 SELECT p.first_name,p.last_name,p.email,p.phone INTO _member.first_name,_member.last_name,_member.email,_member.phone FROM public.profiles p WHERE p.user_id=_uid;
 END IF;
 IF EXISTS (SELECT 1 FROM public.event_waitlist$branch$);
 EXECUTE d;
END $migration$;