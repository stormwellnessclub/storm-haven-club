DO $change$
DECLARE def text; changed text;
BEGIN
 SELECT pg_get_functiondef('public.pt_client_slot_is_full(timestamptz,uuid,uuid,uuid)'::regprocedure) INTO def;
 changed:=replace(def,'IF public.pt_manual_waitlist_slot_eligible(p_start,p_session_type_id,p_trainer_id,p_uid) THEN RETURN true; END IF;', 'IF public.pt_client_time_is_waitlist_only(p_trainer_id,p_start,p_start+make_interval(mins=>st.duration_minutes)) THEN RETURN public.pt_manual_waitlist_slot_eligible(p_start,p_session_type_id,p_trainer_id,p_uid); END IF;');
 IF changed=def THEN RAISE EXCEPTION 'Manual-waitlist fallback anchor not found'; END IF;
 EXECUTE changed;
END $change$;