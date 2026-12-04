DO $migration$
DECLARE definition text;
BEGIN
  SELECT pg_get_functiondef('public.get_my_gift_cards()'::regprocedure) INTO definition;
  IF position('SELECT lower(email) INTO v_email FROM auth.users WHERE id = auth.uid();' IN definition) = 0 THEN
    RAISE EXCEPTION 'Expected gift-card account lookup was not found';
  END IF;
  definition := replace(definition,
    'SELECT lower(email) INTO v_email FROM auth.users WHERE id = auth.uid();',
    'SELECT lower(account.email) INTO v_email FROM auth.users AS account WHERE account.id = auth.uid();');
  EXECUTE definition;
END
$migration$;