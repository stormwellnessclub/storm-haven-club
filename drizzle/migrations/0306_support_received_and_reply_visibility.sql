CREATE OR REPLACE FUNCTION public.kiosk_send_staff_reply(p_conversation_id uuid, p_message text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_email text; v_name text; v_id uuid;
BEGIN
 PERFORM public.assert_kiosk_staff();
 IF p_message IS NULL OR btrim(p_message)='' THEN RAISE EXCEPTION 'Message is required' USING ERRCODE='22023'; END IF;
 SELECT u.email INTO v_email FROM auth.users u WHERE u.id=auth.uid();
 SELECT NULLIF(btrim(coalesce(pr.first_name,'')||' '||coalesce(pr.last_name,'')),'') INTO v_name FROM public.profiles pr WHERE pr.user_id=auth.uid() LIMIT 1;
 INSERT INTO public.email_messages(conversation_id,sender_type,sender_email,sender_name,message_body,is_read) VALUES(p_conversation_id,'staff',coalesce(v_email,''),coalesce(v_name,'Storm Wellness Staff'),p_message,true) RETURNING id INTO v_id;
 UPDATE public.email_conversations SET status=CASE WHEN status IN ('resolved','closed') THEN status ELSE 'in_progress'::public.conversation_status END,last_message_at=now(),updated_at=now(),acknowledged_at=coalesce(acknowledged_at,now()),acknowledged_by=CASE WHEN acknowledged_at IS NULL THEN auth.uid() ELSE acknowledged_by END,acknowledged_by_name=CASE WHEN acknowledged_at IS NULL THEN coalesce(v_name,v_email,'Staff') ELSE acknowledged_by_name END WHERE id=p_conversation_id;
 RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.kiosk_send_staff_reply(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.kiosk_send_staff_reply(uuid,text) TO authenticated;
CREATE OR REPLACE FUNCTION public.staff_support_reply_times(p_conversation_ids uuid[]) RETURNS TABLE(conversation_id uuid,sent_at timestamptz) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 PERFORM public.assert_kiosk_staff();
 IF coalesce(array_length(p_conversation_ids,1),0)>1000 THEN RAISE EXCEPTION 'Too many conversations'; END IF;
 RETURN QUERY SELECT a.conversation_id,max(a.sent_at) FROM public.support_acknowledgements a WHERE a.conversation_id=ANY(p_conversation_ids) AND a.status='sent' GROUP BY a.conversation_id;
END $$;
REVOKE ALL ON FUNCTION public.staff_support_reply_times(uuid[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.staff_support_reply_times(uuid[]) TO authenticated;
CREATE OR REPLACE FUNCTION public.finish_support_acknowledgement(p_id uuid,p_provider_id text,p_error text DEFAULT NULL) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE a public.support_acknowledgements; v_resolved boolean:=false;
BEGIN
 SELECT * INTO a FROM public.support_acknowledgements WHERE id=p_id FOR UPDATE;
 IF a.id IS NULL THEN RAISE EXCEPTION 'Acknowledgement not found'; END IF;
 IF p_provider_id IS NOT NULL THEN
  UPDATE public.support_acknowledgements SET status='sent',provider_id=p_provider_id,sent_at=coalesce(sent_at,now()),last_error=NULL WHERE id=p_id;
  IF a.resolve_requested AND NOT EXISTS(SELECT 1 FROM public.email_messages n JOIN public.email_messages m ON m.id=a.source_message_id WHERE n.conversation_id=a.conversation_id AND n.sender_type='member' AND n.created_at>m.created_at) THEN
   UPDATE public.email_conversations SET status='resolved',updated_at=now() WHERE id=a.conversation_id; v_resolved:=true;
  ELSE
   UPDATE public.email_conversations SET updated_at=now() WHERE id=a.conversation_id;
  END IF;
 ELSIF a.status<>'sent' THEN UPDATE public.support_acknowledgements SET status='failed',last_error=left(p_error,1000) WHERE id=p_id;
 END IF;
 RETURN v_resolved;
END $$;
REVOKE ALL ON FUNCTION public.finish_support_acknowledgement(uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.finish_support_acknowledgement(uuid,text,text) TO service_role;