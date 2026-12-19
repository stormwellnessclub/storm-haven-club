CREATE OR REPLACE FUNCTION public.capture_spa_booking_source(p_id uuid,p_source jsonb) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v jsonb; r public.spa_booking_source_captures; f jsonb; l jsonb;
BEGIN
 IF p_id IS NULL OR p_source IS NULL OR jsonb_typeof(p_source)<>'object' OR octet_length(p_source::text)>2500 THEN RETURN false; END IF;
 v:=public.spa_source_normalize(p_source);
 SELECT * INTO r FROM public.spa_booking_source_captures WHERE id=p_id FOR UPDATE;
 IF FOUND THEN
  IF r.created_at < now()-interval '24 hours' OR (r.user_id IS NOT NULL AND r.user_id IS DISTINCT FROM auth.uid()) THEN RETURN false; END IF;
  f:=r.first_source; l:=r.latest_source;
  IF v->>'label'='Consent declined' OR f->>'label'='Consent declined' THEN f:=v;l:=v;
  ELSE
   IF p_source->>'advertising' IS DISTINCT FROM 'true' THEN
    f:=public.spa_source_normalize(f || jsonb_build_object('analytics',true,'advertising',false));
    l:=public.spa_source_normalize(l || jsonb_build_object('analytics',true,'advertising',false));
   END IF;
   IF v->>'tagged'='true' THEN l:=v; END IF;
  END IF;
  UPDATE public.spa_booking_source_captures SET first_source=f,latest_source=l WHERE id=p_id;
 ELSE INSERT INTO public.spa_booking_source_captures(id,user_id,first_source,latest_source) VALUES(p_id,auth.uid(),v,v); END IF;
 RETURN true;
END $$;
CREATE TABLE public.spa_request_booking_sources (request_id uuid PRIMARY KEY REFERENCES public.spa_service_requests(id),first_source jsonb NOT NULL,latest_source jsonb NOT NULL);
GRANT ALL ON public.spa_request_booking_sources TO service_role;
ALTER TABLE public.spa_request_booking_sources ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.spa_booking_source_on_request() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.spa_booking_source_captures; r public.spa_request_booking_sources;
BEGIN
 IF TG_OP='INSERT' AND NEW.booking_source_capture_id IS NOT NULL THEN
  SELECT * INTO c FROM public.spa_booking_source_captures WHERE id=NEW.booking_source_capture_id AND created_at>=now()-interval '24 hours';
  IF FOUND AND (c.user_id IS NULL OR c.user_id=auth.uid()) THEN INSERT INTO public.spa_request_booking_sources(request_id,first_source,latest_source) VALUES(NEW.id,c.first_source,c.latest_source) ON CONFLICT(request_id) DO NOTHING; END IF;
 END IF;
 IF NEW.appointment_id IS NOT NULL AND (TG_OP='INSERT' OR OLD.appointment_id IS DISTINCT FROM NEW.appointment_id) THEN
  SELECT * INTO r FROM public.spa_request_booking_sources WHERE request_id=NEW.id;
  IF FOUND THEN INSERT INTO public.spa_booking_sources(appointment_id,first_source,latest_source) VALUES(NEW.appointment_id,r.first_source,r.latest_source) ON CONFLICT(appointment_id) DO NOTHING; END IF;
 END IF; RETURN NEW;
END $$;