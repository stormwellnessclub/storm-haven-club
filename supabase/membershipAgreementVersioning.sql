CREATE TABLE public.membership_agreement_versions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), label text NOT NULL, document_url text NOT NULL,
 document_sha256 text NOT NULL, introduced_at timestamptz NOT NULL DEFAULT now(),
 is_current boolean NOT NULL DEFAULT false
);
GRANT SELECT ON public.membership_agreement_versions TO anon,authenticated;
GRANT ALL ON public.membership_agreement_versions TO service_role;
ALTER TABLE public.membership_agreement_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY agreement_versions_read ON public.membership_agreement_versions FOR SELECT TO anon,authenticated USING (true);
CREATE UNIQUE INDEX one_current_membership_agreement ON public.membership_agreement_versions(is_current) WHERE is_current;
INSERT INTO public.membership_agreement_versions(id,label,document_url,document_sha256,introduced_at,is_current) VALUES
 ('2002c5e0-7239-402f-b85a-faeeb44d0ee5','December 2026 — uploaded agreement','https://stormwellnessclub.com/__l5e/assets-v1/2002c5e0-7239-402f-b85a-faeeb44d0ee5/SWC_Membership_Agreement.pdf','d88e65637f4ae08c09babdeac70cc6a4890c2ff2c89893e6e20be3e401ac4861',now(),true);
ALTER TABLE public.members ADD COLUMN agreement_source_application_id uuid REFERENCES public.membership_applications(id), ADD COLUMN agreement_transition_existing boolean NOT NULL DEFAULT false;
CREATE INDEX members_agreement_source_app_idx ON public.members(agreement_source_application_id);
UPDATE public.members SET agreement_transition_existing=true WHERE activated_at IS NOT NULL OR status IN ('active','frozen','past_due','suspended');
CREATE TABLE public.membership_agreement_acceptances (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), member_id uuid REFERENCES public.members(id),
 user_id uuid, application_id uuid REFERENCES public.membership_applications(id),
 version_id uuid REFERENCES public.membership_agreement_versions(id),
 document_url text, document_sha256 text, signed_at timestamptz,
 signature_mode text, signature text, initials jsonb, acknowledgment_text text,
 source text NOT NULL, term_due_on date, recorded_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.membership_agreement_acceptances FROM anon,authenticated;
GRANT SELECT ON public.membership_agreement_acceptances TO authenticated;
GRANT ALL ON public.membership_agreement_acceptances TO service_role;
ALTER TABLE public.membership_agreement_acceptances ENABLE ROW LEVEL SECURITY;
CREATE POLICY agreement_acceptances_read ON public.membership_agreement_acceptances FOR SELECT TO authenticated
 USING (user_id=(select auth.uid()) OR member_id IN (SELECT id FROM public.members WHERE user_id=(select auth.uid())) OR (select public.has_any_role((select auth.uid()), ARRAY['super_admin','admin','manager','front_desk']::public.app_role[])));
CREATE INDEX agreement_acceptances_user_idx ON public.membership_agreement_acceptances(user_id,recorded_at DESC);
CREATE INDEX agreement_acceptances_member_idx ON public.membership_agreement_acceptances(member_id,recorded_at DESC);
CREATE INDEX agreement_acceptances_application_idx ON public.membership_agreement_acceptances(application_id);
CREATE INDEX agreement_acceptances_version_idx ON public.membership_agreement_acceptances(version_id);
CREATE UNIQUE INDEX agreement_one_member_version ON public.membership_agreement_acceptances(member_id,version_id) WHERE member_id IS NOT NULL AND version_id IS NOT NULL;
CREATE UNIQUE INDEX agreement_one_application_version ON public.membership_agreement_acceptances(application_id,version_id) WHERE source='application' AND version_id IS NOT NULL;
-- Historical profile flags do not prove a document version or capture a signature.
INSERT INTO public.membership_agreement_acceptances(user_id,signed_at,source,acknowledgment_text)
 SELECT user_id,membership_agreement_signed_at,'legacy_profile','Previous signed flag and date preserved; document version and actual signature were not recorded.'
 FROM public.profiles WHERE membership_agreement_signed=true;
INSERT INTO public.membership_agreement_acceptances(application_id,user_id,document_url,signed_at,signature_mode,signature,initials,acknowledgment_text,source)
 SELECT id,NULL,application_signing->>'membership_agreement',nullif(application_signing->>'signed_at','')::timestamptz,application_signing->>'mode',application_signing->>'signature',application_signing->'initials',application_signing->>'commitment_text','legacy_application'
 FROM public.membership_applications WHERE application_signing IS NOT NULL;
CREATE FUNCTION public.prevent_agreement_evidence_change() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN RAISE EXCEPTION 'Agreement evidence is append-only; preserve the original record.'; END $$;
CREATE TRIGGER agreement_acceptances_immutable BEFORE UPDATE OR DELETE ON public.membership_agreement_acceptances FOR EACH ROW EXECUTE FUNCTION public.prevent_agreement_evidence_change();
CREATE TRIGGER agreement_versions_immutable BEFORE UPDATE OR DELETE ON public.membership_agreement_versions FOR EACH ROW EXECUTE FUNCTION public.prevent_agreement_evidence_change();
CREATE FUNCTION public.membership_agreement_current() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT to_jsonb(v) FROM public.membership_agreement_versions v WHERE is_current LIMIT 1
$$;
REVOKE ALL ON FUNCTION public.membership_agreement_current() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.membership_agreement_current() TO anon,authenticated,service_role;
-- Merge actual frozen intervals just like membershipCommitment, never bill dates.
CREATE FUNCTION public.membership_agreement_renewal_due(p_member_id uuid) RETURNS date LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE m public.members; anchor date; intro date; frozen_days integer; n integer:=1; due date;
BEGIN
 SELECT * INTO m FROM public.members WHERE id=p_member_id;
 anchor:=coalesce(m.membership_start_date,(m.activated_at AT TIME ZONE 'America/Detroit')::date);
 intro:=(SELECT (introduced_at AT TIME ZONE 'America/Detroit')::date FROM public.membership_agreement_versions WHERE is_current);
 IF anchor IS NULL OR anchor>intro OR EXISTS(SELECT 1 FROM public.member_freezes WHERE member_id=m.id AND status='active') THEN RETURN NULL; END IF;
 WITH ranges AS (
 SELECT greatest(anchor,coalesce(actual_start_date,requested_start_date)) a, least((now() AT TIME ZONE 'America/Detroit')::date,coalesce(actual_end_date,requested_end_date)) b
 FROM public.member_freezes WHERE member_id=m.id AND status='completed'
 ), ordered AS (SELECT *,max(b) OVER (ORDER BY a,b ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) prev_b FROM ranges WHERE b>a),
 grouped AS (SELECT *,sum(CASE WHEN prev_b IS NULL OR a>prev_b THEN 1 ELSE 0 END) OVER (ORDER BY a,b) grp FROM ordered),
 merged AS (SELECT min(a) a,max(b) b FROM grouped GROUP BY grp)
 SELECT coalesce(sum(b-a),0)::integer INTO frozen_days FROM merged;
 LOOP
 due:=(anchor+make_interval(months=>12*n))::date+frozen_days;
 EXIT WHEN due>=intro;
 n:=n+1; IF n>100 THEN RETURN NULL; END IF;
 END LOOP;
 RETURN due;
END $$;
REVOKE ALL ON FUNCTION public.membership_agreement_renewal_due(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.membership_agreement_renewal_due(uuid) TO service_role;
CREATE FUNCTION public.membership_agreement_state_internal(p_member_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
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
 'notice',NOT signed AND (NOT m.agreement_transition_existing OR due<=today+30),
 'uncertain',m.agreement_transition_existing AND due IS NULL AND NOT signed,
 'overdue',m.agreement_transition_existing AND due<=today AND NOT signed,
 'onboarding_complete',signed OR (m.agreement_transition_existing AND legacy));
END $$;
REVOKE ALL ON FUNCTION public.membership_agreement_state_internal(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.membership_agreement_state_internal(uuid) TO service_role;
CREATE FUNCTION public.membership_agreement_state(p_member_id uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE mid uuid;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
 mid:=p_member_id;
 IF mid IS NULL THEN SELECT id INTO mid FROM public.members WHERE user_id=auth.uid() AND status NOT IN ('cancelled','expired') ORDER BY created_at DESC LIMIT 1; END IF;
 IF mid IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.members WHERE id=mid AND user_id=auth.uid()) AND NOT public.has_any_role(auth.uid(),ARRAY['super_admin','admin','manager','front_desk']::public.app_role[]) THEN RAISE EXCEPTION 'Not permitted' USING ERRCODE='42501'; END IF;
 RETURN public.membership_agreement_state_internal(mid);
END $$;
REVOKE ALL ON FUNCTION public.membership_agreement_state(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.membership_agreement_state(uuid) TO authenticated,service_role;
CREATE FUNCTION public.sign_membership_agreement(p_member_id uuid,p_version_id uuid,p_mode text,p_signature text,p_initials jsonb,p_acknowledged boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE m public.members; v public.membership_agreement_versions; result uuid;
BEGIN
 SELECT * INTO m FROM public.members WHERE id=p_member_id FOR UPDATE;
 IF auth.uid() IS NULL OR m.user_id IS DISTINCT FROM auth.uid() OR m.status IN ('cancelled','expired') THEN RAISE EXCEPTION 'Only the linked member may sign' USING ERRCODE='42501'; END IF;
 SELECT * INTO v FROM public.membership_agreement_versions WHERE is_current AND id=p_version_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Agreement changed; review the current version before signing.'; END IF;
 IF p_acknowledged IS DISTINCT FROM true OR coalesce(p_initials->>'membership_agreement','') !~ '^[A-Za-z]{1,10}$' OR coalesce(p_initials->>'commitment','') !~ '^[A-Za-z]{1,10}$' THEN RAISE EXCEPTION 'Review the agreement and initial both acknowledgments.'; END IF;
 IF p_mode='typed' THEN
 IF length(btrim(coalesce(p_signature,'')))<2 OR length(p_signature)>200 THEN RAISE EXCEPTION 'Type your full name as your signature.'; END IF;
 ELSIF p_mode='drawn' THEN
 IF coalesce(p_signature,'') !~ '^data:image/png;base64,[A-Za-z0-9+/=]+$' OR length(p_signature)<100 OR length(p_signature)>50000 THEN RAISE EXCEPTION 'Draw your signature.'; END IF;
 ELSE RAISE EXCEPTION 'Choose a typed or drawn signature.'; END IF;
 INSERT INTO public.membership_agreement_acceptances(member_id,user_id,version_id,document_url,document_sha256,signed_at,signature_mode,signature,initials,acknowledgment_text,source,term_due_on)
 VALUES(m.id,auth.uid(),v.id,v.document_url,v.document_sha256,now(),p_mode,p_signature,p_initials,'I have reviewed the Membership Agreement and affirmatively accept it electronically.','member_portal',CASE WHEN m.agreement_transition_existing THEN public.membership_agreement_renewal_due(m.id) ELSE m.membership_start_date END)
 ON CONFLICT(member_id,version_id) WHERE member_id IS NOT NULL AND version_id IS NOT NULL DO NOTHING RETURNING id INTO result;
 IF result IS NULL THEN SELECT id INTO result FROM public.membership_agreement_acceptances WHERE member_id=m.id AND version_id=v.id; END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.sign_membership_agreement(uuid,uuid,text,text,jsonb,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.sign_membership_agreement(uuid,uuid,text,text,jsonb,boolean) TO authenticated;
CREATE FUNCTION public.record_application_agreement_acceptance() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v public.membership_agreement_versions;
BEGIN
 IF NEW.application_signing IS NULL THEN RETURN NEW; END IF;
 SELECT * INTO v FROM public.membership_agreement_versions WHERE is_current;
 IF NEW.application_signing->>'membership_agreement_version_id' IS DISTINCT FROM v.id::text THEN RETURN NEW; END IF;
 INSERT INTO public.membership_agreement_acceptances(application_id,version_id,document_url,document_sha256,signed_at,signature_mode,signature,initials,acknowledgment_text,source)
 VALUES(NEW.id,v.id,v.document_url,v.document_sha256,(NEW.application_signing->>'signed_at')::timestamptz,NEW.application_signing->>'mode',NEW.application_signing->>'signature',NEW.application_signing->'initials',NEW.application_signing->>'commitment_text','application')
 ON CONFLICT(application_id,version_id) WHERE source='application' AND version_id IS NOT NULL DO NOTHING;
 RETURN NEW;
END $$;
CREATE TRIGGER record_application_agreement_acceptance AFTER INSERT OR UPDATE OF application_signing ON public.membership_applications FOR EACH ROW EXECUTE FUNCTION public.record_application_agreement_acceptance();
CREATE FUNCTION public.enforce_new_member_agreement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE vid uuid; initial_activation boolean;
BEGIN
 IF TG_OP='UPDATE' AND NEW.agreement_transition_existing IS DISTINCT FROM OLD.agreement_transition_existing THEN RAISE EXCEPTION 'The agreement transition marker cannot be changed.'; END IF;
 IF TG_OP='INSERT' AND NEW.agreement_transition_existing THEN RAISE EXCEPTION 'New members cannot use historical agreement status.'; END IF;
 IF NEW.agreement_source_application_id IS NOT NULL AND (TG_OP='INSERT' OR NEW.agreement_source_application_id IS DISTINCT FROM OLD.agreement_source_application_id) THEN
 IF NOT (coalesce(auth.role(),'')='service_role' OR public.has_any_role(auth.uid(),ARRAY['super_admin','admin','manager']::public.app_role[])) THEN RAISE EXCEPTION 'Staff approval is required to link an application.' USING ERRCODE='42501'; END IF;
 END IF;
 initial_activation:=NEW.status='active' AND NOT NEW.agreement_transition_existing AND (TG_OP='INSERT' OR OLD.activated_at IS NULL);
 IF initial_activation THEN
 SELECT id INTO vid FROM public.membership_agreement_versions WHERE is_current;
 IF NOT EXISTS(SELECT 1 FROM public.membership_agreement_acceptances WHERE version_id=vid AND (member_id=NEW.id OR (application_id=NEW.agreement_source_application_id AND source='application'))) THEN RAISE EXCEPTION 'The new Membership Agreement must be signed before activation.'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER enforce_new_member_agreement BEFORE INSERT OR UPDATE ON public.members FOR EACH ROW EXECUTE FUNCTION public.enforce_new_member_agreement();
CREATE FUNCTION public.carry_application_agreement_acceptance() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.agreement_source_application_id IS NULL THEN RETURN NEW; END IF;
 INSERT INTO public.membership_agreement_acceptances(member_id,user_id,application_id,version_id,document_url,document_sha256,signed_at,signature_mode,signature,initials,acknowledgment_text,source,term_due_on)
 SELECT NEW.id,NEW.user_id,a.application_id,a.version_id,a.document_url,a.document_sha256,a.signed_at,a.signature_mode,a.signature,a.initials,a.acknowledgment_text,'application_approval',NEW.membership_start_date
 FROM public.membership_agreement_acceptances a WHERE a.application_id=NEW.agreement_source_application_id AND a.source='application'
 ON CONFLICT(member_id,version_id) WHERE member_id IS NOT NULL AND version_id IS NOT NULL DO NOTHING;
 RETURN NEW;
END $$;
CREATE TRIGGER carry_application_agreement_acceptance AFTER INSERT OR UPDATE OF agreement_source_application_id,user_id ON public.members FOR EACH ROW EXECUTE FUNCTION public.carry_application_agreement_acceptance();
CREATE FUNCTION public.membership_agreement_alerts(p_filter text DEFAULT 'attention',p_offset integer DEFAULT 0,p_limit integer DEFAULT 25) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb; total integer;
BEGIN
 IF NOT public.has_any_role(auth.uid(),ARRAY['super_admin','admin']::public.app_role[]) THEN RAISE EXCEPTION 'Administrator access required' USING ERRCODE='42501'; END IF;
 IF p_filter NOT IN ('attention','upcoming','all') THEN RAISE EXCEPTION 'Invalid filter'; END IF;
 WITH states AS (SELECT m.id,m.first_name,m.last_name,public.membership_agreement_state_internal(m.id) s FROM public.members m WHERE m.status NOT IN ('cancelled','expired')),
 filtered AS (SELECT * FROM states WHERE NOT (s->>'signed')::boolean AND (p_filter='all' OR (p_filter='attention' AND (coalesce((s->>'overdue')::boolean,false) OR (s->>'uncertain')::boolean OR NOT (s->>'onboarding_complete')::boolean)) OR (p_filter='upcoming' AND (s->>'notice')::boolean)))
 SELECT count(*) INTO total FROM filtered;
 WITH states AS (SELECT m.id,m.first_name,m.last_name,public.membership_agreement_state_internal(m.id) s FROM public.members m WHERE m.status NOT IN ('cancelled','expired')),
 filtered AS (SELECT * FROM states WHERE NOT (s->>'signed')::boolean AND (p_filter='all' OR (p_filter='attention' AND (coalesce((s->>'overdue')::boolean,false) OR (s->>'uncertain')::boolean OR NOT (s->>'onboarding_complete')::boolean)) OR (p_filter='upcoming' AND (s->>'notice')::boolean)))
 SELECT coalesce(jsonb_agg(to_jsonb(f)),'[]'::jsonb) INTO result FROM (SELECT * FROM filtered ORDER BY s->>'due_on' NULLS FIRST,id OFFSET greatest(p_offset,0) LIMIT least(greatest(p_limit,1),100)) f;
 RETURN jsonb_build_object('rows',result,'total',total);
END $$;
REVOKE ALL ON FUNCTION public.membership_agreement_alerts(text,integer,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.membership_agreement_alerts(text,integer,integer) TO authenticated;
-- No access, payment, Stripe, or membership-status changes for an unsigned renewal.
REVOKE ALL ON FUNCTION public.prevent_agreement_evidence_change(), public.record_application_agreement_acceptance(), public.enforce_new_member_agreement(), public.carry_application_agreement_acceptance() FROM PUBLIC,anon,authenticated;

CREATE OR REPLACE FUNCTION public.validate_application_signing() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE k text; s jsonb; v public.membership_agreement_versions;
BEGIN
 IF TG_OP='UPDATE' AND NEW.application_signing IS NOT DISTINCT FROM OLD.application_signing THEN RETURN NEW; END IF;
 IF NEW.application_signing IS NULL THEN
   IF TG_OP='INSERT' AND coalesce(auth.role(),'') IN ('anon','authenticated') THEN RAISE EXCEPTION 'Initials and a typed or drawn signature are required.' USING ERRCODE='23514'; END IF;
   RETURN NEW;
 END IF;
 s := NEW.application_signing;
 SELECT * INTO v FROM public.membership_agreement_versions WHERE is_current;
 IF s->>'membership_agreement_version_id' IS DISTINCT FROM v.id::text THEN RAISE EXCEPTION 'Review and sign the new Membership Agreement before submitting.' USING ERRCODE='23514'; END IF;
 FOREACH k IN ARRAY ARRAY['commitment','initiation_fee','membership_agreement','liability_waiver','card_on_file','final_readiness'] LOOP
   IF coalesce(s->'initials'->>k,'') !~ '^[A-Za-z]{1,10}$' THEN RAISE EXCEPTION 'Initial each acknowledgment before submitting.' USING ERRCODE='23514'; END IF;
 END LOOP;
 IF s->>'mode'='typed' THEN
   IF length(btrim(coalesce(s->>'signature',''))) < 2 OR length(s->>'signature') > 200 THEN RAISE EXCEPTION 'A typed signature is required.' USING ERRCODE='23514'; END IF;
 ELSIF s->>'mode'='drawn' THEN
   IF coalesce(s->>'signature','') !~ '^data:image/png;base64,[A-Za-z0-9+/=]+$' OR length(s->>'signature') > 50000 OR length(s->>'signature') < 100 THEN RAISE EXCEPTION 'A drawn signature is required.' USING ERRCODE='23514'; END IF;
 ELSE RAISE EXCEPTION 'Choose a typed or drawn signature.' USING ERRCODE='23514'; END IF;
 IF NEW.one_year_commitment IS DISTINCT FROM true OR NEW.ack_initiation_fee IS DISTINCT FROM true OR NEW.membership_agreement_signed IS DISTINCT FROM true OR NEW.liability_waiver_signed IS DISTINCT FROM true OR NEW.ack_card_on_file IS DISTINCT FROM true OR NEW.ack_final_readiness IS DISTINCT FROM true THEN RAISE EXCEPTION 'Acknowledge every application term before signing.' USING ERRCODE='23514'; END IF;
 NEW.application_signing := s || jsonb_build_object('signed_at',now(),'version',v.label,'membership_agreement_version_id',v.id,'membership_agreement_sha256',v.document_sha256,'commitment_text','I understand that Storm Wellness Club membership requires a commitment of one year (12 months) upon activation. There is no early termination option.','membership_agreement',v.document_url,'liability_waiver','liability-waiver-2026-12-20.pdf');
 RETURN NEW;
END $$;
