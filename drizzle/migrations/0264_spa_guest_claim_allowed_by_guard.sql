-- A client may claim a guest booking made under her own confirmed email (user_id NULL -> her id).
-- Everything else a client could change stays limited to cancelling.
CREATE OR REPLACE FUNCTION public.guard_spa_appointments_member_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  changed text[];
  col text;
  allowed constant text[] := ARRAY['status','cancelled_at','cancellation_reason','member_notes','updated_at'];
BEGIN
  IF public.is_privileged_row_writer() THEN
    RETURN NEW;
  END IF;

  changed := public.changed_columns(to_jsonb(OLD), to_jsonb(NEW));

  -- Guest-booking claim: only the account link changes, from empty to the caller, and the
  -- booking's guest email is the caller's own confirmed email.
  IF OLD.user_id IS NULL
     AND NEW.user_id = auth.uid()
     AND OLD.guest_email IS NOT NULL AND btrim(OLD.guest_email) <> ''
     AND changed <@ ARRAY['user_id','updated_at']::text[]
     AND EXISTS (
       SELECT 1 FROM auth.users u
        WHERE u.id = auth.uid()
          AND u.email_confirmed_at IS NOT NULL
          AND lower(trim(u.email)) = lower(trim(OLD.guest_email))
     ) THEN
    RETURN NEW;
  END IF;

  FOREACH col IN ARRAY changed LOOP
    IF NOT (col = ANY(allowed)) THEN
      RAISE EXCEPTION 'Not allowed to change % on your spa appointment', col USING ERRCODE = '42501';
    END IF;
  END LOOP;

  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IS DISTINCT FROM 'cancelled' THEN
    RAISE EXCEPTION 'You may only cancel your spa appointment' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

-- The catch-up no longer hides a refusal: it is written to the database log.
CREATE OR REPLACE FUNCTION public.claim_my_spa_guest_appointments()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_count integer := 0;
BEGIN
  IF v_uid IS NULL THEN RETURN 0; END IF;
  SELECT lower(trim(u.email)) INTO v_email FROM auth.users u WHERE u.id = v_uid AND u.email_confirmed_at IS NOT NULL;
  IF v_email IS NULL OR v_email = '' THEN RETURN 0; END IF;
  BEGIN
    UPDATE public.spa_appointments sa SET user_id = v_uid
     WHERE sa.user_id IS NULL AND sa.guest_email IS NOT NULL AND lower(trim(sa.guest_email)) = v_email;
    GET DIAGNOSTICS v_count = ROW_COUNT;
    UPDATE public.spa_body_wrap_intakes i SET user_id = v_uid FROM public.spa_guest_checkouts c
     WHERE c.appointment_id = i.appointment_id AND i.user_id = c.id AND lower(c.guest_email) = v_email;
    UPDATE public.spa_intake_forms i SET user_id = v_uid FROM public.spa_guest_checkouts c
     WHERE c.appointment_id = i.appointment_id AND i.user_id = c.id AND lower(c.guest_email) = v_email;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'claim_my_spa_guest_appointments refused for %: % (%)', v_uid, SQLERRM, SQLSTATE;
    RETURN 0;
  END;
  RETURN v_count;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.claim_my_spa_guest_appointments() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.claim_my_spa_guest_appointments() TO authenticated;