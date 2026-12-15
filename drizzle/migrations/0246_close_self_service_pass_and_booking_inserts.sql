DROP POLICY IF EXISTS "Users can insert their own guest passes" ON public.guest_passes;
DROP POLICY IF EXISTS "Users can create their own bookings" ON public.class_bookings;

REVOKE EXECUTE ON FUNCTION public.account_credit_balance(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.generate_gift_card_code()
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_alphabet TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code TEXT;
  v_exists BOOLEAN;
  v_i INT;
  v_attempts INT := 0;
  v_bytes bytea;
BEGIN
  LOOP
    -- Cryptographically secure bytes; 32 symbols divide 256 evenly, so no bias.
    v_bytes := extensions.gen_random_bytes(8);
    v_code := 'STORM-';
    FOR v_i IN 1..4 LOOP
      v_code := v_code || substr(v_alphabet, 1 + (get_byte(v_bytes, v_i - 1) % 32), 1);
    END LOOP;
    v_code := v_code || '-';
    FOR v_i IN 5..8 LOOP
      v_code := v_code || substr(v_alphabet, 1 + (get_byte(v_bytes, v_i - 1) % 32), 1);
    END LOOP;

    SELECT EXISTS(SELECT 1 FROM public.gift_cards WHERE code = v_code) INTO v_exists;
    EXIT WHEN NOT v_exists;
    v_attempts := v_attempts + 1;
    IF v_attempts > 20 THEN
      RAISE EXCEPTION 'Could not generate unique gift card code';
    END IF;
  END LOOP;
  RETURN v_code;
END;
$function$;

CREATE OR REPLACE FUNCTION public.generate_mothers_day_code()
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  result text := 'MOM-';
  i int;
  v_bytes bytea := extensions.gen_random_bytes(6);
BEGIN
  FOR i IN 1..6 LOOP
    result := result || substr(chars, 1 + (get_byte(v_bytes, i - 1) % 32), 1);
  END LOOP;
  RETURN result;
END;
$function$;