CREATE OR REPLACE FUNCTION public.membership_agreement_state_internal(p_member_id uuid)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE m public.members; v public.membership_agreement_versions; due date; signed boolean; legacy boolean; history jsonb; today date:=(now() AT TIME ZONE 'America/Detroit')::date;
BEGIN
 SELECT * INTO v FROM public.membership_agreement_versions WHERE is_current;
 SELECT * INTO m FROM public.members WHERE id=p_member_id;
 IF NOT FOUND THEN RETURN jsonb_build_object('current',to_jsonb(v),'required',false,'signed',false,'history','[]'::jsonb); END IF;
 due:=CASE WHEN m.agreement_transition_existing THEN public.membership_agreement_renewal_due(m.id) ELSE NULL END;
 SELECT EXISTS(SELECT 1 FROM public.membership_agreement_acceptances WHERE member_id=m.id AND version_id=v.id) INTO signed;
 SELECT EXISTS(SELECT 1 FROM public.membership_agreement_acceptances WHERE user_id=m.user_id AND source='legacy_profile') INTO legacy;
 SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY recorded_at DESC,id),'[]'::jsonb) INTO history FROM public.membership_agreement_acceptances a WHERE member_id=m.id OR (user_id=m.user_id AND source='legacy_profile');
 RETURN jsonb_build_object('current',to_jsonb(v),'member_id',m.id,'due_on',due,'signed',signed,'legacy_on_file',legacy,'history',history,
 'required',NOT signed AND (NOT m.agreement_transition_existing OR due<=today),
 'notice',NOT signed AND (NOT m.agreement_transition_existing OR due<=today),
 'uncertain',m.agreement_transition_existing AND due IS NULL AND NOT signed,
 'overdue',m.agreement_transition_existing AND due<=today AND NOT signed,
 'onboarding_complete',signed OR (m.agreement_transition_existing AND legacy));
END $function$;