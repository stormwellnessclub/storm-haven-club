-- Isolated pre-migration function fixture. Never applied to the live database.
CREATE OR REPLACE FUNCTION public.reserve_event_seat(_slug text, _phone text DEFAULT NULL::text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  _uid uuid := auth.uid();
  _event public.events%ROWTYPE;
  _member public.members%ROWTYPE;
  _sold int;
  _ticket_id uuid;
  _priority boolean;
BEGIN
  IF _uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_signed_in');
  END IF;
  SELECT * INTO _event FROM public.events WHERE slug = _slug;
  IF _event.id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_found');
  END IF;
  IF _event.status NOT IN ('on_sale','published') THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_open');
  END IF;
  SELECT * INTO _member FROM public.members
  WHERE user_id = _uid AND status IN ('active','frozen')
  LIMIT 1;
  IF _member.id IS NULL THEN
    SELECT * INTO _member FROM public.members
    WHERE lower(email) = lower(coalesce(public.current_user_email(), '')) AND status IN ('active','frozen')
    LIMIT 1;
  END IF;
  IF _member.id IS NULL AND NOT public.has_staff_event_access(_uid) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_member');
  END IF;
  IF NOT public.has_staff_event_access(_uid) AND NOT public.member_meets_event_eligibility(_member, _event.eligibility, _event.eligible_tiers) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_eligible');
  END IF;
  IF _member.id IS NULL AND public.has_staff_event_access(_uid) THEN
    SELECT p.first_name,p.last_name,p.email,p.phone INTO _member.first_name,_member.last_name,_member.email,_member.phone FROM public.profiles p WHERE p.user_id=_uid;
  END IF;
  _priority := coalesce(_member.is_founding_member,false) OR lower(coalesce(_member.membership_type,'')) LIKE 'diamond%';
  IF _event.general_access_starts_at IS NOT NULL AND now() < _event.general_access_starts_at THEN
    IF NOT (_event.early_access_starts_at IS NOT NULL AND now() >= _event.early_access_starts_at AND _priority) THEN
      RETURN jsonb_build_object('ok', false, 'reason', 'not_yet_open');
    END IF;
  END IF;
  IF EXISTS (SELECT 1 FROM public.event_tickets t WHERE t.event_id = _event.id AND t.status = 'paid' AND t.user_id = _uid) THEN
    RETURN jsonb_build_object('ok', true, 'reason', 'already_reserved');
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext(_event.id::text));
  SELECT count(*)::int INTO _sold FROM public.event_tickets t WHERE t.event_id = _event.id AND (t.status = 'paid' OR (t.status = 'pending' AND t.created_at > now() - interval '15 minutes'));
  IF coalesce(_sold,0) >= _event.capacity THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'full');
  END IF;
  INSERT INTO public.event_tickets (event_id,user_id,buyer_email,buyer_first_name,buyer_last_name,buyer_phone,ticket_type,amount_cents,status)
    VALUES (_event.id,_uid,lower(_member.email),_member.first_name,_member.last_name,coalesce(_phone,_member.phone),'member',0,'paid') RETURNING id INTO _ticket_id;
  UPDATE public.event_waitlist SET status = 'converted', updated_at = now() WHERE event_id = _event.id AND status = 'waiting' AND user_id = _uid;
  RETURN jsonb_build_object('ok',true,'reason','reserved','ticket_id',_ticket_id,'email',lower(_member.email),'first_name',_member.first_name,'last_name',_member.last_name);
END;
$function$;
