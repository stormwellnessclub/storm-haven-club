CREATE TABLE public.spa_booking_source_captures (id uuid PRIMARY KEY, user_id uuid, first_source jsonb NOT NULL, latest_source jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.spa_booking_source_captures TO service_role;
ALTER TABLE public.spa_booking_source_captures ENABLE ROW LEVEL SECURITY;
CREATE INDEX spa_booking_source_captures_user_idx ON public.spa_booking_source_captures(user_id);
CREATE TABLE public.spa_booking_sources (appointment_id uuid PRIMARY KEY REFERENCES public.spa_appointments(id), first_source jsonb NOT NULL, latest_source jsonb NOT NULL, recorded_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.spa_booking_sources TO authenticated;
GRANT ALL ON public.spa_booking_sources TO service_role;
ALTER TABLE public.spa_booking_sources ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Only administrators read booking sources" ON public.spa_booking_sources FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')) OR (select public.has_role((select auth.uid()), 'super_admin')));
ALTER TABLE public.spa_appointments ADD COLUMN booking_source_capture_id uuid;
ALTER TABLE public.spa_guest_checkouts ADD COLUMN booking_source_capture_id uuid;
ALTER TABLE public.spa_service_requests ADD COLUMN booking_source_capture_id uuid;
COMMENT ON COLUMN public.spa_appointments.booking_source_capture_id IS 'Opaque visit capability only; source details are stored separately with admin-only access.';
CREATE FUNCTION public.spa_source_normalize(p_source jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE s text; m text; c text; h text; path text; label text; evidence text; ads boolean; g boolean; f boolean;
BEGIN
 IF p_source->>'analytics' IS DISTINCT FROM 'true' THEN RETURN jsonb_build_object('label','Consent declined','evidence','Visit-source collection not permitted'); END IF;
 s:=lower(coalesce(p_source->>'source','')); m:=lower(coalesce(p_source->>'medium','')); c:=coalesce(p_source->>'campaign',''); h:=lower(coalesce(p_source->>'referrer','')); path:=coalesce(p_source->>'landing','');
 IF length(s)>60 OR s !~ '^[a-z0-9_. -]*$' THEN s:=''; END IF;
 IF length(m)>40 OR m !~ '^[a-z0-9_. -]*$' THEN m:=''; END IF;
 IF length(c)>100 OR c !~ '^[a-zA-Z0-9_. -]*$' THEN c:=''; END IF;
 IF length(h)>120 OR h !~ '^[a-z0-9.-]*$' THEN h:=''; END IF;
 IF length(path)>160 OR path !~ '^/([a-zA-Z0-9_/-]*)$' OR path ~ '^/(admin|frontdesk|kiosk|member|portal|go|unsubscribe|auth|events/print-requests|eventsportal)' THEN path:=''; END IF;
 ads:=p_source->>'advertising'='true'; g:=ads AND p_source->>'googleClick'='true'; f:=ads AND p_source->>'metaClick'='true';
 IF NOT coalesce(ads,false) AND m IN ('cpc','ppc','paid','paid_social','paid-social','display') THEN s:='';m:='';c:=''; END IF;
 label:='Direct / unknown'; evidence:='No identifiable referring source';
 IF coalesce(g,false) OR (ads AND s='google' AND m IN ('cpc','ppc','paid','display')) THEN label:='Google ad'; evidence:=CASE WHEN g THEN 'Google ad-click marker' ELSE 'Paid campaign link' END;
 ELSIF ads AND s IN ('facebook','instagram','meta','fb','ig') AND m IN ('cpc','ppc','paid','paid_social','paid-social','display') THEN label:='Facebook / Instagram ad'; evidence:='Paid campaign link';
 ELSIF m='email' THEN label:='Tracked email'; evidence:='Email campaign link';
 ELSIF m IN ('sms','text') THEN label:='Tracked text'; evidence:='Text campaign link';
 ELSIF s IN ('facebook','instagram','meta','fb','ig') OR coalesce(f,false) OR h ~ '(^|\.)(facebook\.com|instagram\.com)$' THEN label:='Facebook / Instagram link'; evidence:='Social link; paid vs organic not established';
 ELSIF h ~ '(^|\.)google\.[a-z.]+$' THEN label:='Google search'; evidence:='Google referring site; no paid marker recorded';
 ELSIF h<>'' THEN label:='Other referring site'; evidence:='External referring host';
 ELSIF s<>'' THEN label:='Tagged link'; evidence:='Campaign source marker'; END IF;
 RETURN jsonb_strip_nulls(jsonb_build_object('label',label,'evidence',evidence,'source',nullif(s,''),'medium',nullif(m,''),'campaign',nullif(c,''),'referrer',nullif(h,''),'landing',nullif(path,''),'tagged',s<>'' OR m<>'' OR coalesce(g,false) OR coalesce(f,false)));
END $$;
REVOKE ALL ON FUNCTION public.spa_source_normalize(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.spa_source_normalize(jsonb) TO service_role;
CREATE FUNCTION public.capture_spa_booking_source(p_id uuid,p_source jsonb) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v jsonb; r public.spa_booking_source_captures;
BEGIN
 IF p_id IS NULL OR p_source IS NULL OR jsonb_typeof(p_source)<>'object' OR octet_length(p_source::text)>2500 THEN RETURN false; END IF;
 v:=public.spa_source_normalize(p_source);
 SELECT * INTO r FROM public.spa_booking_source_captures WHERE id=p_id FOR UPDATE;
 IF FOUND THEN
  IF r.created_at < now()-interval '24 hours' OR (r.user_id IS NOT NULL AND r.user_id IS DISTINCT FROM auth.uid()) THEN RETURN false; END IF;
  IF v->>'label'='Consent declined' THEN UPDATE public.spa_booking_source_captures SET first_source=v,latest_source=v WHERE id=p_id;
  ELSIF v->>'tagged'='true' THEN UPDATE public.spa_booking_source_captures SET latest_source=v WHERE id=p_id; END IF;
 ELSE INSERT INTO public.spa_booking_source_captures(id,user_id,first_source,latest_source) VALUES(p_id,auth.uid(),v,v); END IF;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.capture_spa_booking_source(uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.capture_spa_booking_source(uuid,jsonb) TO anon,authenticated,service_role;
CREATE FUNCTION public.spa_copy_booking_source(p_appointment uuid,p_capture uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.spa_booking_source_captures; a public.spa_appointments;
BEGIN
 SELECT * INTO c FROM public.spa_booking_source_captures WHERE id=p_capture AND created_at>=now()-interval '24 hours'; IF NOT FOUND THEN RETURN; END IF;
 SELECT * INTO a FROM public.spa_appointments WHERE id=p_appointment; IF NOT FOUND THEN RETURN; END IF;
 IF c.user_id IS NOT NULL AND c.user_id IS DISTINCT FROM a.user_id THEN RETURN; END IF;
 INSERT INTO public.spa_booking_sources(appointment_id,first_source,latest_source) VALUES(a.id,c.first_source,c.latest_source) ON CONFLICT(appointment_id) DO NOTHING;
END $$;
REVOKE ALL ON FUNCTION public.spa_copy_booking_source(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.spa_copy_booking_source(uuid,uuid) TO service_role;
CREATE FUNCTION public.spa_booking_source_on_appointment() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NEW.booking_source_capture_id IS NOT NULL THEN PERFORM public.spa_copy_booking_source(NEW.id,NEW.booking_source_capture_id); END IF; RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.spa_booking_source_on_appointment() FROM PUBLIC;
CREATE TRIGGER spa_booking_source_after_insert AFTER INSERT ON public.spa_appointments FOR EACH ROW EXECUTE FUNCTION public.spa_booking_source_on_appointment();
CREATE FUNCTION public.spa_booking_source_on_checkout() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 IF NEW.appointment_id IS NOT NULL AND NEW.booking_source_capture_id IS NOT NULL AND (TG_OP='INSERT' OR OLD.appointment_id IS DISTINCT FROM NEW.appointment_id) THEN PERFORM public.spa_copy_booking_source(NEW.appointment_id,NEW.booking_source_capture_id); END IF; RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.spa_booking_source_on_checkout() FROM PUBLIC;
CREATE TRIGGER spa_booking_source_checkout AFTER INSERT OR UPDATE OF appointment_id ON public.spa_guest_checkouts FOR EACH ROW EXECUTE FUNCTION public.spa_booking_source_on_checkout();
CREATE FUNCTION public.spa_booking_source_on_request() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.spa_appointments; c public.spa_booking_source_captures;
BEGIN
 IF NEW.appointment_id IS NOT NULL AND NEW.booking_source_capture_id IS NOT NULL AND (TG_OP='INSERT' OR OLD.appointment_id IS DISTINCT FROM NEW.appointment_id) THEN
 SELECT * INTO a FROM public.spa_appointments WHERE id=NEW.appointment_id;
 SELECT * INTO c FROM public.spa_booking_source_captures WHERE id=NEW.booking_source_capture_id;
 IF a.id IS NOT NULL AND c.id IS NOT NULL AND (c.user_id IS NULL OR c.user_id=a.user_id) THEN INSERT INTO public.spa_booking_sources(appointment_id,first_source,latest_source) VALUES(a.id,c.first_source,c.latest_source) ON CONFLICT(appointment_id) DO NOTHING; END IF;
 END IF; RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.spa_booking_source_on_request() FROM PUBLIC;
CREATE TRIGGER spa_booking_source_request AFTER INSERT OR UPDATE OF appointment_id ON public.spa_service_requests FOR EACH ROW EXECUTE FUNCTION public.spa_booking_source_on_request();