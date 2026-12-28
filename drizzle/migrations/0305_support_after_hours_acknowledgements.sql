CREATE TABLE public.support_acknowledgements (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), conversation_id uuid NOT NULL REFERENCES public.email_conversations(id), source_message_id uuid NOT NULL REFERENCES public.email_messages(id), reply_message_id uuid REFERENCES public.email_messages(id), closed_key text NOT NULL,
 status text NOT NULL DEFAULT 'processing' CHECK(status IN ('processing','failed','sent')), attempts integer NOT NULL DEFAULT 1, claimed_at timestamptz NOT NULL DEFAULT now(), resolve_requested boolean NOT NULL DEFAULT false, provider_id text, last_error text, sent_at timestamptz, UNIQUE(conversation_id,closed_key));
CREATE INDEX support_ack_source_idx ON public.support_acknowledgements(source_message_id);
CREATE INDEX support_ack_reply_idx ON public.support_acknowledgements(reply_message_id);
GRANT ALL ON public.support_acknowledgements TO service_role;
ALTER TABLE public.support_acknowledgements ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.reserve_support_acknowledgement(p_message_id uuid,p_closed_key text,p_resolve boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE m public.email_messages; c public.email_conversations; a public.support_acknowledgements; r uuid; resolved boolean:=false;
BEGIN
 SELECT * INTO m FROM public.email_messages WHERE id=p_message_id;
 IF m.id IS NULL OR m.sender_type<>'member' THEN RETURN jsonb_build_object('skip','not_incoming'); END IF;
 SELECT * INTO c FROM public.email_conversations WHERE id=m.conversation_id FOR UPDATE;
 IF c.id IS NULL OR coalesce(c.category,'support')<>'support' OR p_closed_key IS NULL OR length(p_closed_key)>60 THEN RETURN jsonb_build_object('skip','not_support'); END IF;
 SELECT * INTO a FROM public.support_acknowledgements WHERE conversation_id=c.id AND closed_key=p_closed_key FOR UPDATE;
 IF a.id IS NOT NULL THEN
   IF p_resolve THEN UPDATE public.support_acknowledgements SET resolve_requested=true WHERE id=a.id; a.resolve_requested:=true; END IF;
   IF a.status='sent' THEN
     IF a.resolve_requested AND NOT EXISTS(SELECT 1 FROM public.email_messages n JOIN public.email_messages original ON original.id=a.source_message_id WHERE n.conversation_id=c.id AND n.sender_type='member' AND n.created_at>original.created_at) THEN UPDATE public.email_conversations SET status='resolved',updated_at=now() WHERE id=c.id; resolved:=true; END IF;
     RETURN jsonb_build_object('skip','already_sent','resolved',resolved);
   END IF;
   IF (a.status='processing' AND a.claimed_at>now()-interval '3 minutes') OR a.attempts>=3 THEN RETURN jsonb_build_object('skip','claimed_or_retry_limit'); END IF;
   UPDATE public.support_acknowledgements SET status='processing',claimed_at=now(),attempts=attempts+1 WHERE id=a.id RETURNING * INTO a;
 ELSE
   IF EXISTS(SELECT 1 FROM public.email_messages WHERE conversation_id=c.id AND sender_type='staff' AND created_at>m.created_at) THEN RETURN jsonb_build_object('skip','staff_already_replied'); END IF;
   INSERT INTO public.support_acknowledgements(conversation_id,source_message_id,closed_key,resolve_requested) VALUES(c.id,m.id,p_closed_key,p_resolve) RETURNING * INTO a;
   INSERT INTO public.email_messages(conversation_id,sender_type,sender_email,sender_name,message_body,is_read) VALUES(c.id,'staff','support@stormwellnessclub.com','Automatic reply',E'Thank you for contacting Storm Wellness Club. You’ve reached us after hours. Your message will be addressed when we reopen.\n\nFor any billing or membership questions or inquiries, please email admin@stormwellnessclub.com.',false) RETURNING id INTO r;
   UPDATE public.support_acknowledgements SET reply_message_id=r WHERE id=a.id;
   UPDATE public.email_conversations SET last_message_at=now(),updated_at=now() WHERE id=c.id;
 END IF;
 RETURN jsonb_build_object('id',a.id,'messageId',a.source_message_id,'attempts',a.attempts);
END $$;
CREATE FUNCTION public.finish_support_acknowledgement(p_id uuid,p_provider_id text,p_error text DEFAULT NULL) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.support_acknowledgements; v_resolved boolean:=false;
BEGIN
 SELECT * INTO a FROM public.support_acknowledgements WHERE id=p_id FOR UPDATE;
 IF a.id IS NULL THEN RAISE EXCEPTION 'Acknowledgement not found'; END IF;
 IF p_provider_id IS NOT NULL THEN
   UPDATE public.support_acknowledgements SET status='sent',provider_id=p_provider_id,sent_at=coalesce(sent_at,now()),last_error=NULL WHERE id=p_id;
   IF a.resolve_requested AND NOT EXISTS(SELECT 1 FROM public.email_messages n JOIN public.email_messages m ON m.id=a.source_message_id WHERE n.conversation_id=a.conversation_id AND n.sender_type='member' AND n.created_at>m.created_at) THEN
     UPDATE public.email_conversations SET status='resolved',updated_at=now() WHERE id=a.conversation_id; v_resolved:=true;
   END IF;
 ELSIF a.status<>'sent' THEN UPDATE public.support_acknowledgements SET status='failed',last_error=left(p_error,1000) WHERE id=p_id;
 END IF;
 RETURN v_resolved;
END $$;
CREATE FUNCTION public.dispatch_support_after_hours() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.sender_type='member' AND EXISTS(SELECT 1 FROM public.email_conversations WHERE id=NEW.conversation_id AND coalesce(category,'support')='support') THEN
   PERFORM net.http_post(url:='https://cqzmrdzwgsujgbjqpoxh.supabase.co/functions/v1/support-after-hours',headers:=jsonb_build_object('Content-Type','application/json','x-internal-task-token',public.internal_task_token()),body:=jsonb_build_object('messageId',NEW.id),timeout_milliseconds:=60000);
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER support_after_hours_on_message AFTER INSERT ON public.email_messages FOR EACH ROW EXECUTE FUNCTION public.dispatch_support_after_hours();
CREATE FUNCTION public.retry_failed_support_ack() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.status='failed' AND NEW.attempts<3 AND (OLD.status,OLD.attempts) IS DISTINCT FROM (NEW.status,NEW.attempts) THEN
   PERFORM net.http_post(url:='https://cqzmrdzwgsujgbjqpoxh.supabase.co/functions/v1/support-after-hours',headers:=jsonb_build_object('Content-Type','application/json','x-internal-task-token',public.internal_task_token()),body:=jsonb_build_object('messageId',NEW.source_message_id),timeout_milliseconds:=60000);
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER support_ack_retry_on_failure AFTER UPDATE ON public.support_acknowledgements FOR EACH ROW EXECUTE FUNCTION public.retry_failed_support_ack();
REVOKE ALL ON FUNCTION public.reserve_support_acknowledgement(uuid,text,boolean),public.finish_support_acknowledgement(uuid,text,text),public.dispatch_support_after_hours(),public.retry_failed_support_ack() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_support_acknowledgement(uuid,text,boolean),public.finish_support_acknowledgement(uuid,text,text) TO service_role;