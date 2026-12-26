CREATE OR REPLACE FUNCTION public.validate_application_signing() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE k text; s jsonb; v public.membership_agreement_versions;
BEGIN
 IF TG_OP='UPDATE' AND NEW.application_signing IS NOT DISTINCT FROM OLD.application_signing THEN RETURN NEW; END IF;
 IF NEW.application_signing IS NULL THEN
   IF TG_OP='INSERT' AND coalesce(auth.role(),'') IN ('anon','authenticated') THEN RAISE EXCEPTION 'Initials and a typed or drawn signature are required.' USING ERRCODE='23514'; END IF;
   RETURN NEW;
 END IF;
 s := NEW.application_signing;
 IF s->>'independent_acknowledged' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'Accept the independent twelve-month contractual commitment before signing.' USING ERRCODE='23514'; END IF;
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
 NEW.application_signing := s || jsonb_build_object('independent_acknowledgment_text','ACKNOWLEDGMENT OF TWELVE (12) MONTH CONTRACTUAL MEMBERSHIP COMMITMENT

I expressly acknowledge that I am entering into a legally binding twelve (12) month membership commitment with Storm Wellness Club.

I understand that monthly payments are provided as an installment payment arrangement toward my annual contractual obligation and that my membership is not a month-to-month membership.

I understand that this Membership Agreement does not provide me with a contractual right to voluntarily terminate my membership prior to the completion of my twelve (12) month contractual term.

I acknowledge and accept responsibility for fulfilling my contractual financial obligations throughout the agreed membership term.

I confirm that I have read, understood, and knowingly and voluntarily accepted these terms prior to signing my Membership Agreement with Storm Wellness Club.', 'signed_at',now(),'version',v.label,'membership_agreement_version_id',v.id,'membership_agreement_sha256',v.document_sha256,'commitment_text','I accept the one year (12 months) annual commitment, monthly installments toward that obligation, and restrictions on voluntary early termination in the Membership Agreement','membership_agreement',v.document_url,'liability_waiver','liability-waiver-2026-12-20.pdf');
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.sign_membership_agreement(p_member_id uuid,p_version_id uuid,p_mode text,p_signature text,p_initials jsonb,p_acknowledged boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE m public.members; v public.membership_agreement_versions; result uuid;
BEGIN
 SELECT * INTO m FROM public.members WHERE id=p_member_id FOR UPDATE;
 IF auth.uid() IS NULL OR m.user_id IS DISTINCT FROM auth.uid() OR m.status IN ('cancelled','expired') THEN RAISE EXCEPTION 'Only the linked member may sign' USING ERRCODE='42501'; END IF;
 SELECT * INTO v FROM public.membership_agreement_versions WHERE is_current AND id=p_version_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Agreement changed; review the current version before signing.'; END IF;
 IF p_acknowledged IS DISTINCT FROM true OR coalesce(p_initials->>'membership_agreement','') !~ '^[A-Za-z]{1,10}$' OR coalesce(p_initials->>'commitment','') !~ '^[A-Za-z]{1,10}$' THEN RAISE EXCEPTION 'Review the agreement and initial both acknowledgments.'; END IF;
 IF p_initials->>'independent_acknowledged' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'Accept the independent twelve-month contractual commitment before signing.'; END IF;
 IF p_mode='typed' THEN
 IF length(btrim(coalesce(p_signature,'')))<2 OR length(p_signature)>200 THEN RAISE EXCEPTION 'Type your full name as your signature.'; END IF;
 ELSIF p_mode='drawn' THEN
 IF coalesce(p_signature,'') !~ '^data:image/png;base64,[A-Za-z0-9+/=]+$' OR length(p_signature)<100 OR length(p_signature)>50000 THEN RAISE EXCEPTION 'Draw your signature.'; END IF;
 ELSE RAISE EXCEPTION 'Choose a typed or drawn signature.'; END IF;
 INSERT INTO public.membership_agreement_acceptances(member_id,user_id,version_id,document_url,document_sha256,signed_at,signature_mode,signature,initials,acknowledgment_text,source,term_due_on)
 VALUES(m.id,auth.uid(),v.id,v.document_url,v.document_sha256,now(),p_mode,p_signature,p_initials,'I have reviewed the Membership Agreement and affirmatively accept it electronically.

ACKNOWLEDGMENT OF TWELVE (12) MONTH CONTRACTUAL MEMBERSHIP COMMITMENT

I expressly acknowledge that I am entering into a legally binding twelve (12) month membership commitment with Storm Wellness Club.

I understand that monthly payments are provided as an installment payment arrangement toward my annual contractual obligation and that my membership is not a month-to-month membership.

I understand that this Membership Agreement does not provide me with a contractual right to voluntarily terminate my membership prior to the completion of my twelve (12) month contractual term.

I acknowledge and accept responsibility for fulfilling my contractual financial obligations throughout the agreed membership term.

I confirm that I have read, understood, and knowingly and voluntarily accepted these terms prior to signing my Membership Agreement with Storm Wellness Club.','member_portal',CASE WHEN m.agreement_transition_existing THEN public.membership_agreement_renewal_due(m.id) ELSE m.membership_start_date END)
 ON CONFLICT(member_id,version_id) WHERE member_id IS NOT NULL AND version_id IS NOT NULL DO NOTHING RETURNING id INTO result;
 IF result IS NULL THEN SELECT id INTO result FROM public.membership_agreement_acceptances WHERE member_id=m.id AND version_id=v.id; END IF;
 RETURN result;
END $$;

CREATE OR REPLACE FUNCTION public.record_application_agreement_acceptance() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v public.membership_agreement_versions;
BEGIN
 IF NEW.application_signing IS NULL THEN RETURN NEW; END IF;
 SELECT * INTO v FROM public.membership_agreement_versions WHERE is_current;
 IF NEW.application_signing->>'membership_agreement_version_id' IS DISTINCT FROM v.id::text THEN RETURN NEW; END IF;
 INSERT INTO public.membership_agreement_acceptances(application_id,version_id,document_url,document_sha256,signed_at,signature_mode,signature,initials,acknowledgment_text,source)
 VALUES(NEW.id,v.id,v.document_url,v.document_sha256,(NEW.application_signing->>'signed_at')::timestamptz,NEW.application_signing->>'mode',NEW.application_signing->>'signature',NEW.application_signing->'initials',concat_ws(E'\n\n',NEW.application_signing->>'commitment_text',NEW.application_signing->>'independent_acknowledgment_text'),'application')
 ON CONFLICT(application_id,version_id) WHERE source='application' AND version_id IS NOT NULL DO NOTHING;
 RETURN NEW;
END $$;
