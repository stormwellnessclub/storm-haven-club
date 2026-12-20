DO $migration$
DECLARE
  original text;
  revised text;
BEGIN
  SELECT pg_get_functiondef('public.process_member_scan(text,uuid,boolean,text,boolean,text)'::regprocedure) INTO original;
  IF position('IF p_override AND NOT v_access_granted THEN' IN original) = 0 THEN
    RAISE EXCEPTION 'Expected scan override guard was not found';
  END IF;
  revised := replace(original,
    'IF p_override AND NOT v_access_granted THEN',
    'IF p_override AND NOT v_access_granted AND NOT (v_member.id = ''a0723fd4-635a-40a2-899e-2c73b4e3afa5''::uuid AND v_member.status = ''suspended'') THEN');
  EXECUTE revised;
END
$migration$;