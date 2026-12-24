CREATE TABLE public.spa_room_pairs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 appointment_a uuid NOT NULL UNIQUE REFERENCES public.spa_appointments(id) DEFERRABLE INITIALLY DEFERRED,
 appointment_b uuid NOT NULL UNIQUE REFERENCES public.spa_appointments(id) DEFERRABLE INITIALLY DEFERRED,
 room_id uuid NOT NULL REFERENCES public.spa_rooms(id),
 staff_a uuid NOT NULL REFERENCES public.spa_therapists(id),
 staff_b uuid NOT NULL REFERENCES public.spa_therapists(id),
 appointment_date date NOT NULL, appointment_time time NOT NULL,
 duration_minutes integer NOT NULL CHECK(duration_minutes > 0),
 cleanup_minutes integer NOT NULL DEFAULT 15 CHECK(cleanup_minutes >= 0),
 approved_by uuid, approval_note text NOT NULL CHECK(length(btrim(approval_note)) > 0),
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(appointment_a <> appointment_b), CHECK(staff_a <> staff_b)
);
REVOKE ALL ON public.spa_room_pairs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.spa_room_pairs TO authenticated;
GRANT ALL ON public.spa_room_pairs TO service_role;
ALTER TABLE public.spa_room_pairs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff can read approved room pairs" ON public.spa_room_pairs FOR SELECT TO authenticated
 USING(public.has_any_role(auth.uid(),ARRAY['super_admin','admin','manager','front_desk','spa_staff']::public.app_role[]));
CREATE INDEX spa_room_pairs_room_date_idx ON public.spa_room_pairs(room_id,appointment_date);
CREATE INDEX spa_room_pairs_staff_a_idx ON public.spa_room_pairs(staff_a);
CREATE INDEX spa_room_pairs_staff_b_idx ON public.spa_room_pairs(staff_b);
CREATE INDEX spa_room_pairs_approved_by_idx ON public.spa_room_pairs(approved_by);

CREATE FUNCTION public.spa_pair_allows_room(_candidate uuid,_existing uuid,_date date,_time time,_duration integer,_cleanup integer,_staff uuid,_room uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.spa_room_pairs p
 WHERE ((_candidate=p.appointment_a AND _existing=p.appointment_b AND _staff=p.staff_a)
 OR (_candidate=p.appointment_b AND _existing=p.appointment_a AND _staff=p.staff_b))
 AND p.room_id=_room AND p.appointment_date=_date AND p.appointment_time=_time
 AND p.duration_minutes=_duration AND p.cleanup_minutes=coalesce(_cleanup,15));
$$;
REVOKE ALL ON FUNCTION public.spa_pair_allows_room(uuid,uuid,date,time,integer,integer,uuid,uuid) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.guard_spa_room_pair() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('spa:'||NEW.appointment_date::text,0));
 IF EXISTS(SELECT 1 FROM public.spa_room_pairs p WHERE p.id<>NEW.id AND
 (p.appointment_a IN(NEW.appointment_a,NEW.appointment_b) OR p.appointment_b IN(NEW.appointment_a,NEW.appointment_b)))
 THEN RAISE EXCEPTION 'An appointment already belongs to an approved room pair.'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_spa_room_pair() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER spa_pair_unique_guard BEFORE INSERT OR UPDATE ON public.spa_room_pairs FOR EACH ROW EXECUTE FUNCTION public.guard_spa_room_pair();

-- Only pair-related bookings get this additional guard; ordinary historical bookings are unchanged.
CREATE FUNCTION public.enforce_spa_room_pair_booking() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.spa_room_pairs; c record;
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended('spa:'||NEW.appointment_date::text,0));
 SELECT * INTO p FROM public.spa_room_pairs WHERE NEW.id IN(appointment_a,appointment_b);
 IF FOUND AND (NEW.room_id IS DISTINCT FROM p.room_id OR NEW.appointment_date IS DISTINCT FROM p.appointment_date
 OR NEW.appointment_time IS DISTINCT FROM p.appointment_time OR NEW.duration_minutes IS DISTINCT FROM p.duration_minutes
 OR coalesce(NEW.cleanup_minutes,15)<>p.cleanup_minutes
 OR NEW.staff_id IS DISTINCT FROM CASE WHEN NEW.id=p.appointment_a THEN p.staff_a ELSE p.staff_b END)
 THEN RAISE EXCEPTION 'An approved shared-room booking cannot change its room, therapist or time independently.' USING ERRCODE='23514'; END IF;
 IF NEW.status NOT IN('confirmed','pending','checked_in','in_progress') THEN RETURN NEW; END IF;
 IF p.id IS NULL AND NOT EXISTS(SELECT 1 FROM public.spa_room_pairs x WHERE x.room_id=NEW.room_id AND x.appointment_date=NEW.appointment_date)
 THEN RETURN NEW; END IF;
 SELECT * INTO c FROM public.check_spa_appointment_conflict(NEW.appointment_date,NEW.appointment_time,NEW.duration_minutes,NEW.cleanup_minutes,NEW.staff_id,NEW.room_id,NEW.id);
 IF c.has_conflict THEN RAISE EXCEPTION 'Shared-room booking conflict: %',c.conflict_type USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.enforce_spa_room_pair_booking() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER spa_room_pair_booking_guard BEFORE INSERT OR UPDATE ON public.spa_appointments FOR EACH ROW EXECUTE FUNCTION public.enforce_spa_room_pair_booking();

CREATE FUNCTION public.staff_book_spa_room_pair(_service uuid,_date date,_time time,_room uuid,_staff_a uuid,_staff_b uuid,_guest_a jsonb,_guest_b jsonb,_notes text,_approval text)
RETURNS uuid[] LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE svc public.spa_services; a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); g jsonb; t uuid; i integer;
BEGIN
 IF auth.role() IS DISTINCT FROM 'service_role' AND NOT public.has_any_role(auth.uid(),ARRAY['super_admin','admin','manager','front_desk','spa_staff']::public.app_role[])
 THEN RAISE EXCEPTION 'Only staff can approve shared-room bookings.' USING ERRCODE='42501'; END IF;
 IF _staff_a IS NULL OR _staff_b IS NULL OR _staff_a=_staff_b OR _date IS NULL OR _time IS NULL OR _room IS NULL
 THEN RAISE EXCEPTION 'Two different therapists, a room, date and time are required.'; END IF;
 SELECT * INTO svc FROM public.spa_services WHERE id=_service AND is_active;
 IF NOT FOUND OR svc.category NOT ILIKE '%massage%' THEN RAISE EXCEPTION 'An active massage service is required.'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.spa_rooms WHERE id=_room AND is_active) THEN RAISE EXCEPTION 'Room is unavailable.'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('spa:'||_date::text,0));
 FOR i IN 1..2 LOOP
  g:=CASE WHEN i=1 THEN _guest_a ELSE _guest_b END; t:=CASE WHEN i=1 THEN _staff_a ELSE _staff_b END;
  IF jsonb_typeof(g) IS DISTINCT FROM 'object' OR coalesce(btrim(g->>'name'),'')='' OR coalesce(g->>'email','') !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' OR length(public.phone_tail(g->>'phone')) IS DISTINCT FROM 10
  THEN RAISE EXCEPTION 'Each guest needs a name, email and phone.'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.spa_therapists WHERE id=t AND is_active)
  OR NOT EXISTS(SELECT 1 FROM public.spa_therapist_services WHERE therapist_id=t AND service_id::text=_service::text)
  THEN RAISE EXCEPTION 'Therapist is not approved for this massage.'; END IF;
 END LOOP;
 IF coalesce(btrim(_approval),'')='' THEN RAISE EXCEPTION 'Staff approval reason is required, including any booking outside posted hours.'; END IF;
 IF lower(btrim(_guest_a->>'email'))=lower(btrim(_guest_b->>'email')) THEN RAISE EXCEPTION 'Use a separate email for each guest.'; END IF;
 INSERT INTO public.spa_room_pairs(appointment_a,appointment_b,room_id,staff_a,staff_b,appointment_date,appointment_time,duration_minutes,cleanup_minutes,approved_by,approval_note)
 VALUES(a,b,_room,_staff_a,_staff_b,_date,_time,svc.duration_minutes,coalesce(svc.cleanup_minutes,15),auth.uid(),_approval);
 INSERT INTO public.spa_appointments(id,service_id,service_name,service_category,service_price,member_price,appointment_date,appointment_time,duration_minutes,cleanup_minutes,status,staff_id,room_id,staff_notes,guest_name,guest_email,guest_phone,created_via,created_by_user_id)
 SELECT x.id,svc.id::text,svc.name,svc.category,svc.price,svc.member_price,_date,_time,svc.duration_minutes,coalesce(svc.cleanup_minutes,15),'confirmed',x.staff,_room,_notes,x.g->>'name',lower(btrim(x.g->>'email')),x.g->>'phone','walk_in_guest',auth.uid()
 FROM (VALUES(a,_staff_a,_guest_a),(b,_staff_b,_guest_b)) AS x(id,staff,g);
 RETURN ARRAY[a,b];
END $$;
REVOKE ALL ON FUNCTION public.staff_book_spa_room_pair(uuid,date,time,uuid,uuid,uuid,jsonb,jsonb,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.staff_book_spa_room_pair(uuid,date,time,uuid,uuid,uuid,jsonb,jsonb,text,text) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.check_spa_appointment_conflict(p_appointment_date date,p_appointment_time time,p_duration_minutes integer,p_cleanup_minutes integer DEFAULT 15,p_staff_id uuid DEFAULT NULL,p_room_id uuid DEFAULT NULL,p_exclude_appointment_id uuid DEFAULT NULL)
RETURNS TABLE(has_conflict boolean,conflict_type text,conflicting_appointment_id uuid) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE v_start timestamp:=p_appointment_date+p_appointment_time; v_end timestamp; v_id uuid;
BEGIN
 v_end:=v_start+make_interval(mins=>p_duration_minutes+coalesce(p_cleanup_minutes,15));
 v_id:=public.spa_closure_conflict_id(p_appointment_date,p_appointment_time,p_duration_minutes,p_cleanup_minutes,p_staff_id,p_room_id,p_exclude_appointment_id);
 IF v_id IS NOT NULL THEN RETURN QUERY SELECT true,'schedule_closed'::text,v_id; RETURN; END IF;
 IF p_staff_id IS NOT NULL THEN
 SELECT b.id INTO v_id FROM public.spa_therapist_blocks b WHERE b.therapist_id=p_staff_id AND b.block_date=p_appointment_date AND tsrange(b.block_date+b.start_time,b.block_date+b.end_time,'[)') && tsrange(v_start,v_end,'[)') LIMIT 1;
 IF v_id IS NOT NULL THEN RETURN QUERY SELECT true,'staff_block'::text,v_id; RETURN; END IF;
 END IF;
 SELECT a.id INTO v_id FROM public.spa_appointments a WHERE a.appointment_date=p_appointment_date AND a.staff_id=p_staff_id AND a.status IN ('confirmed','pending','checked_in','in_progress') AND (p_exclude_appointment_id IS NULL OR a.id<>p_exclude_appointment_id) AND tsrange(a.appointment_date+a.appointment_time,a.appointment_date+a.appointment_time+make_interval(mins=>coalesce(a.duration_minutes,60)+coalesce(a.cleanup_minutes,15)),'[)') && tsrange(v_start,v_end,'[)') LIMIT 1;
 IF v_id IS NOT NULL THEN RETURN QUERY SELECT true,'staff'::text,v_id; RETURN; END IF;
 SELECT a.id INTO v_id FROM public.spa_appointments a WHERE a.appointment_date=p_appointment_date AND a.room_id=p_room_id AND NOT public.spa_pair_allows_room(p_exclude_appointment_id,a.id,p_appointment_date,p_appointment_time,p_duration_minutes,p_cleanup_minutes,p_staff_id,p_room_id) AND a.status IN ('confirmed','pending','checked_in','in_progress') AND (p_exclude_appointment_id IS NULL OR a.id<>p_exclude_appointment_id) AND tsrange(a.appointment_date+a.appointment_time,a.appointment_date+a.appointment_time+make_interval(mins=>coalesce(a.duration_minutes,60)+coalesce(a.cleanup_minutes,15)),'[)') && tsrange(v_start,v_end,'[)') LIMIT 1;
 IF v_id IS NOT NULL THEN RETURN QUERY SELECT true,'room'::text,v_id; RETURN; END IF;
 RETURN QUERY SELECT false,NULL::text,NULL::uuid;
END $$;
