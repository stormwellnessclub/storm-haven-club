DO $migration$
DECLARE
  definition text;
  original text;
BEGIN
  SELECT pg_get_functiondef('public.reserve_event_seat(text,text)'::regprocedure) INTO original;
  definition := replace(original,
    E'  IF _member.id IS NULL THEN\n    SELECT * INTO _member FROM public.members\n    WHERE lower(email) = lower(coalesce(public.current_user_email(), '''')) AND status IN (''active'',''frozen'')\n    LIMIT 1;\n  END IF;\n', '');
  definition := replace(definition,
    '  SELECT * INTO _member FROM public.members',
    E'  IF _event.is_included IS DISTINCT FROM true OR coalesce(_event.member_price_cents, 0) <> 0 THEN\n    RETURN jsonb_build_object(''ok'', false, ''reason'', ''payment_required'');\n  END IF;\n\n  SELECT * INTO _member FROM public.members');
  IF definition = original OR position('payment_required' in definition) = 0 OR position('public.current_user_email()' in definition) > 0 THEN
    RAISE EXCEPTION 'Included-seat guard could not be installed safely';
  END IF;
  EXECUTE definition;
END;
$migration$;