-- Gives a spa therapist their own sign-in that shows only their own appointments.
-- Access comes from spa_therapists.user_id, set only by a manager or admin pressing
-- "Send login email" (send-team-login). It never grants spa_staff, which can see and edit every appointment.
ALTER TABLE public.spa_therapists
  ADD COLUMN user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL;

-- Roles that can edit therapist details must not be able to hand out logins directly.
CREATE FUNCTION public.guard_spa_therapist_login() RETURNS trigger
LANGUAGE plpgsql SET search_path TO 'public' AS $f$
BEGIN
  IF current_user IN ('anon', 'authenticated') THEN
    IF TG_OP = 'INSERT' AND NEW.user_id IS NOT NULL
       OR TG_OP = 'UPDATE' AND NEW.user_id IS DISTINCT FROM OLD.user_id THEN
      RAISE EXCEPTION 'Therapist logins are turned on and off with the login button.' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END $f$;
CREATE TRIGGER spa_therapist_login_guard BEFORE INSERT OR UPDATE ON public.spa_therapists
  FOR EACH ROW EXECUTE FUNCTION public.guard_spa_therapist_login();

-- What the admin screen needs to show the right button for each therapist.
CREATE FUNCTION public.get_spa_therapist_logins()
RETURNS TABLE (therapist_id uuid, login_on boolean, has_account boolean, account_name text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  SELECT t.id, t.user_id IS NOT NULL, u.id IS NOT NULL,
         NULLIF(trim(concat_ws(' ', u.raw_user_meta_data->>'first_name', u.raw_user_meta_data->>'last_name')), '')
  FROM public.spa_therapists t
  LEFT JOIN auth.users u ON u.id = COALESCE(t.user_id,
    (SELECT x.id FROM auth.users x WHERE lower(x.email) = lower(trim(t.email)) LIMIT 1))
  WHERE public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager']::public.app_role[]);
$f$;

CREATE FUNCTION public.set_spa_therapist_login(_therapist_id uuid, _on boolean)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $f$
DECLARE v_email text; v_user uuid;
BEGIN
  IF public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager']::public.app_role[]) IS NOT TRUE THEN
    RAISE EXCEPTION 'Only a manager or admin can change therapist logins.' USING ERRCODE = '42501';
  END IF;
  SELECT lower(trim(email)) INTO v_email FROM public.spa_therapists WHERE id = _therapist_id FOR UPDATE;
  IF NOT FOUND THEN RETURN 'not_found'; END IF;
  IF _on IS NOT TRUE THEN
    UPDATE public.spa_therapists SET user_id = NULL WHERE id = _therapist_id;
    RETURN 'off';
  END IF;
  IF COALESCE(v_email, '') = '' THEN RETURN 'no_email'; END IF;
  SELECT id INTO v_user FROM auth.users WHERE lower(email) = v_email LIMIT 1;
  IF v_user IS NULL THEN RETURN 'no_account'; END IF;
  IF EXISTS (SELECT 1 FROM public.spa_therapists WHERE user_id = v_user AND id <> _therapist_id) THEN
    RETURN 'already_used';
  END IF;
  UPDATE public.spa_therapists SET user_id = v_user WHERE id = _therapist_id;
  RETURN 'on';
END $f$;

-- Internal: one display name for a booking. Not callable from the website.
CREATE FUNCTION public.team_person_name(_user_id uuid, _member_id uuid, _typed_name text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  SELECT COALESCE(
    (SELECT NULLIF(trim(concat_ws(' ', m.first_name, m.last_name)), '') FROM public.members m WHERE m.id = _member_id),
    NULLIF(trim(_typed_name), ''),
    (SELECT NULLIF(trim(concat_ws(' ', m.first_name, m.last_name)), '') FROM public.members m WHERE m.user_id = _user_id LIMIT 1),
    (SELECT NULLIF(trim(concat_ws(' ', n.first_name, n.last_name)), '') FROM public.non_member_profiles n WHERE n.user_id = _user_id LIMIT 1),
    (SELECT NULLIF(trim(concat_ws(' ', p.first_name, p.last_name)), '') FROM public.profiles p WHERE p.user_id = _user_id LIMIT 1),
    (SELECT NULLIF(trim(c.full_name), '') FROM public.pt_client_profiles c WHERE c.user_id = _user_id LIMIT 1),
    'Guest');
$f$;

-- What the signed-in person can open on the staff side. Everything is tied to linked account ids, never to an email.
CREATE FUNCTION public.get_my_team_access()
RETURNS TABLE (first_name text, instructor_id uuid, is_trainer boolean, therapist_id uuid, has_membership boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  SELECT COALESCE(i.first_name, split_part(t.full_name, ' ', 1), p.first_name),
         i.id, COALESCE(public.pt_is_pt_trainer(i.id), false), t.id,
         EXISTS (SELECT 1 FROM public.members m WHERE m.user_id = auth.uid()
                 AND m.status::text IN ('active', 'pending_activation', 'frozen', 'past_due'))
  FROM (SELECT auth.uid() AS uid) me
  LEFT JOIN public.instructors i ON i.user_id = me.uid AND i.is_active
       AND public.has_any_role(me.uid, ARRAY['class_instructor','super_admin','admin','manager']::public.app_role[])
  LEFT JOIN public.spa_therapists t ON t.user_id = me.uid AND t.is_active
  LEFT JOIN LATERAL (SELECT x.first_name FROM public.profiles x WHERE x.user_id = me.uid LIMIT 1) p ON true
  WHERE me.uid IS NOT NULL
  LIMIT 1;
$f$;

-- The person's own classes, training sessions, spa appointments and blocked time, in club time.
-- No prices, payments, tips, phone numbers or emails.
CREATE FUNCTION public.get_my_team_schedule(_from date, _to date)
RETURNS TABLE (kind text, item_id uuid, client_user_id uuid, day date, start_time time, minutes integer, title text,
               client_name text, place text, status text, booked integer, capacity integer, note text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  WITH me AS (SELECT * FROM public.get_my_team_access()),
  span AS (SELECT _from AS a, LEAST(_to, _from + 31) AS b)
  SELECT 'class', s.id, NULL::uuid, s.session_date, s.start_time,
         (EXTRACT(EPOCH FROM (s.end_time - s.start_time)) / 60)::integer, COALESCE(ct.name, 'Class'),
         NULL::text, s.room::text, CASE WHEN s.is_cancelled THEN 'cancelled' ELSE 'scheduled' END,
         (SELECT count(*)::integer FROM public.class_bookings b
           WHERE b.session_id = s.id AND b.status::text IN ('confirmed', 'completed', 'no_show')),
         s.max_capacity, NULL::text
  FROM public.class_sessions s JOIN me ON me.instructor_id = s.instructor_id CROSS JOIN span
  LEFT JOIN public.class_types ct ON ct.id = s.class_type_id
  WHERE s.session_date BETWEEN span.a AND span.b AND NOT COALESCE(s.is_hidden, false)
  UNION ALL
  SELECT 'training', a.id, a.user_id, (a.starts_at AT TIME ZONE 'America/Detroit')::date,
         (a.starts_at AT TIME ZONE 'America/Detroit')::time, a.duration_minutes, COALESCE(st.name, 'Personal training'),
         public.team_person_name(a.user_id, NULL, NULL), NULL::text,
         CASE WHEN a.status::text = 'scheduled' AND a.checked_in_at IS NOT NULL THEN 'checked_in' ELSE a.status::text END,
         NULL::integer, NULL::integer, NULL::text
  FROM public.pt_appointments a JOIN me ON me.instructor_id = a.instructor_id CROSS JOIN span
  LEFT JOIN public.pt_session_types st ON st.id = a.session_type_id
  WHERE a.starts_at >= (span.a::timestamp AT TIME ZONE 'America/Detroit')
    AND a.starts_at < ((span.b + 1)::timestamp AT TIME ZONE 'America/Detroit') AND NOT COALESCE(a.is_waitlist, false)
    AND a.status::text NOT IN ('cancelled', 'late_cancel')
  UNION ALL
  SELECT 'spa', a.id, NULL::uuid, a.appointment_date, a.appointment_time, a.duration_minutes, a.service_name,
         public.team_person_name(a.user_id, a.member_id, a.guest_name), r.name::text, a.status::text,
         NULL::integer, NULL::integer, a.member_notes
  FROM public.spa_appointments a JOIN me ON me.therapist_id = a.staff_id CROSS JOIN span
  LEFT JOIN public.spa_rooms r ON r.id = a.room_id
  WHERE a.appointment_date BETWEEN span.a AND span.b AND a.status::text <> 'cancelled'
  UNION ALL
  SELECT 'blocked', b.id, NULL::uuid, b.block_date, b.start_time,
         (EXTRACT(EPOCH FROM (b.end_time - b.start_time)) / 60)::integer, 'Blocked time', NULL::text, NULL::text,
         NULL::text, NULL::integer, NULL::integer, b.note
  FROM public.spa_therapist_blocks b JOIN me ON me.therapist_id = b.therapist_id CROSS JOIN span
  WHERE b.block_date BETWEEN span.a AND span.b
  ORDER BY 4, 5;
$f$;

-- Who is in one of my own classes. Empty for anyone who does not teach it.
CREATE FUNCTION public.get_my_class_roster(_session_id uuid)
RETURNS TABLE (booking_id uuid, name text, status text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  SELECT b.id,
         CASE WHEN b.is_admin_hold THEN COALESCE(NULLIF(trim(b.walk_in_name), ''), 'Held seat')
              ELSE public.team_person_name(b.user_id, b.member_id, b.walk_in_name) END,
         CASE WHEN b.is_admin_hold THEN 'held' ELSE b.status::text END
  FROM public.class_bookings b
  JOIN public.class_sessions s ON s.id = b.session_id
  JOIN public.get_my_team_access() me ON me.instructor_id = s.instructor_id
  WHERE b.session_id = _session_id AND b.status::text IN ('confirmed', 'completed', 'no_show')
  ORDER BY 2;
$f$;

-- Names and sessions left for training clients. Trainers share clients, so every trainer sees them all.
-- People who only teach classes get nothing. No prices or contact details.
CREATE FUNCTION public.pt_team_client_basics()
RETURNS TABLE (user_id uuid, name text, pass_id uuid, pack_name text, sessions_total integer, sessions_remaining integer, expires_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  WITH clients AS (
    SELECT c.user_id FROM public.pt_client_profiles c
    UNION SELECT a.user_id FROM public.pt_appointments a
    UNION SELECT x.user_id FROM public.pt_passes x
  )
  SELECT c.user_id, public.team_person_name(c.user_id, NULL, NULL), p.id, p.pack_name::text, p.sessions_total, p.sessions_remaining, p.expires_at::timestamptz
  FROM clients c
  LEFT JOIN public.pt_passes p ON p.user_id = c.user_id AND p.status::text = 'active'
  WHERE c.user_id IS NOT NULL AND (
    public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager','front_desk']::public.app_role[])
    OR EXISTS (SELECT 1 FROM public.get_my_team_access() me WHERE me.is_trainer));
$f$;

-- Before inviting someone to staff: does that email already have a Storm account? An admin then adds the role by hand.
CREATE FUNCTION public.staff_invite_existing_account(_email text)
RETURNS TABLE (user_id uuid, name text, is_member boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $f$
  SELECT u.id, public.team_person_name(u.id, NULL, NULL), EXISTS (SELECT 1 FROM public.members m WHERE m.user_id = u.id)
  FROM auth.users u
  WHERE lower(u.email) = lower(trim(_email))
    AND public.has_any_role(auth.uid(), ARRAY['super_admin','admin']::public.app_role[])
  LIMIT 1;
$f$;

REVOKE ALL ON FUNCTION public.guard_spa_therapist_login(), public.team_person_name(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_spa_therapist_logins(), public.set_spa_therapist_login(uuid, boolean), public.get_my_team_access(),
  public.get_my_team_schedule(date, date), public.get_my_class_roster(uuid), public.pt_team_client_basics(),
  public.staff_invite_existing_account(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_spa_therapist_logins(), public.set_spa_therapist_login(uuid, boolean), public.get_my_team_access(),
  public.get_my_team_schedule(date, date), public.get_my_class_roster(uuid), public.pt_team_client_basics(),
  public.staff_invite_existing_account(text) TO authenticated, service_role;
