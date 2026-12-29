-- The records behind every number on the Founder dashboard, and whether each part of the club is connected. Owner only.
-- Each list uses the same rules as _founder_days (0310), so a list always adds up to the number it was opened from.

CREATE FUNCTION public._founder_person(p_user uuid, p_member uuid, p_other text) RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v text;
BEGIN
  IF p_member IS NOT NULL THEN SELECT nullif(btrim(concat_ws(' ', m.first_name, m.last_name)), '') INTO v FROM public.members m WHERE m.id = p_member; END IF;
  IF v IS NULL AND p_user IS NOT NULL THEN SELECT nullif(btrim(concat_ws(' ', p.first_name, p.last_name)), '') INTO v FROM public.profiles p WHERE p.user_id = p_user LIMIT 1; END IF;
  RETURN coalesce(v, nullif(btrim(p_other), ''), 'No name on file');
END $$;

-- One shape for every kind of record. n is how much the row adds to the count, places is only for classes, cents only for money.
CREATE FUNCTION public._founder_rows(p_what text, p_from date, p_to date)
RETURNS TABLE (id text, day date, start integer, title text, who text, detail text, state text, n bigint, places bigint, cents bigint, link text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
DECLARE z CONSTANT text := 'America/Detroit'; lo timestamptz := p_from::timestamp AT TIME ZONE z; hi timestamptz := (p_to + 1)::timestamp AT TIME ZONE z;
BEGIN
  IF p_what = 'classes' THEN RETURN QUERY
    SELECT c.id::text, c.session_date, (extract(hour FROM c.start_time) * 60 + extract(minute FROM c.start_time))::int, y.name::text, nullif(btrim(concat_ws(' ', i.first_name, i.last_name)), ''),
      c.room::text, NULL::text, c.current_enrollment::bigint, c.max_capacity::bigint, NULL::bigint, '/admin/class-roster/' || c.id
    FROM public.class_sessions c LEFT JOIN public.class_types y ON y.id = c.class_type_id LEFT JOIN public.instructors i ON i.id = c.instructor_id
    WHERE c.session_date BETWEEN p_from AND p_to AND NOT c.is_cancelled AND NOT c.is_hidden;
  ELSIF p_what = 'spa' THEN RETURN QUERY
    SELECT s.id::text, s.appointment_date, (extract(hour FROM s.appointment_time) * 60 + extract(minute FROM s.appointment_time))::int, s.service_name::text, public._founder_person(s.user_id, s.member_id, s.guest_name),
      s.duration_minutes || ' minutes', s.status::text, 1::bigint, NULL::bigint, NULL::bigint, '/admin/appointments?date=' || s.appointment_date || '&open=' || s.id
    FROM public.spa_appointments s WHERE s.appointment_date BETWEEN p_from AND p_to AND s.status !~* 'cancel|no.?show|declin';
  ELSIF p_what = 'training' THEN RETURN QUERY
    SELECT a.id::text, (a.starts_at AT TIME ZONE z)::date, (extract(hour FROM a.starts_at AT TIME ZONE z) * 60 + extract(minute FROM a.starts_at AT TIME ZONE z))::int, 'Training with ' || coalesce(i.first_name, 'no trainer set'), public._founder_person(a.user_id, NULL, NULL),
      a.duration_minutes || ' minutes', a.status::text, 1::bigint, NULL::bigint, NULL::bigint, '/admin/pt/schedule?date=' || (a.starts_at AT TIME ZONE z)::date || '&open=' || a.id
    FROM public.pt_appointments a LEFT JOIN public.instructors i ON i.id = a.instructor_id
    WHERE a.starts_at >= lo AND a.starts_at < hi AND NOT a.is_waitlist AND a.status::text IN ('scheduled','completed');
  ELSIF p_what = 'booked' THEN RETURN QUERY
    SELECT r.* FROM public._founder_rows('classes', p_from, p_to) r UNION ALL SELECT r.* FROM public._founder_rows('spa', p_from, p_to) r UNION ALL SELECT r.* FROM public._founder_rows('training', p_from, p_to) r;
  ELSIF p_what = 'cafe' THEN RETURN QUERY
    SELECT o.id::text, (o.created_at AT TIME ZONE z)::date, (extract(hour FROM o.created_at AT TIME ZONE z) * 60 + extract(minute FROM o.created_at AT TIME ZONE z))::int,
      CASE WHEN jsonb_typeof(o.order_items) = 'array' AND jsonb_array_length(o.order_items) > 0 THEN (SELECT string_agg(coalesce(x->>'name', x->>'item_name', 'Item') || CASE WHEN coalesce(x->>'quantity', '1') <> '1' THEN ' x' || (x->>'quantity') ELSE '' END, ', ') FROM jsonb_array_elements(o.order_items) x) ELSE 'Café order' END,
      public._founder_person(o.user_id, o.member_id, 'Walk-in'), nullif(replace(coalesce(o.payment_method, ''), '_', ' '), ''), o.status::text, 1::bigint, NULL::bigint, round(o.total_amount * 100)::bigint, '/admin/cafe?order=' || o.id
    FROM public.cafe_orders o WHERE o.created_at >= lo AND o.created_at < hi AND o.status IN ('completed','ready','preparing');
  ELSIF p_what IN ('money','refunds') THEN RETURN QUERY
    SELECT r.id::text, r.business_date, (extract(hour FROM r.occurred_at AT TIME ZONE z) * 60 + extract(minute FROM r.occurred_at AT TIME ZONE z))::int, coalesce(nullif(r.label, ''), nullif(r.description, ''), replace(r.area, '_', ' ')), CASE WHEN r.member_id IS NULL THEN NULL ELSE public._founder_person(NULL, r.member_id, NULL) END,
      replace(r.area, '_', ' ') || ', ' || replace(r.tender, '_', ' '), CASE r.kind WHEN 'sale' THEN NULL ELSE replace(r.kind, '_', ' ') END, 1::bigint, NULL::bigint, r.net_cents::bigint,
      CASE WHEN r.member_id IS NOT NULL THEN '/admin/members/' || r.member_id ELSE '/admin/reports?report=daily-sales-breakdown&from=' || r.business_date || '&to=' || r.business_date END
    FROM public.revenue_ledger r WHERE r.business_date BETWEEN p_from AND p_to AND r.area <> 'gift_cards' AND (p_what = 'money' OR r.kind <> 'sale');
  ELSIF p_what = 'visits' THEN RETURN QUERY
    SELECT k.id::text, (k.checked_in_at AT TIME ZONE z)::date, (extract(hour FROM k.checked_in_at AT TIME ZONE z) * 60 + extract(minute FROM k.checked_in_at AT TIME ZONE z))::int, public._founder_person(NULL, k.member_id, NULL), NULL::text,
      NULL::text, NULL::text, 1::bigint, NULL::bigint, NULL::bigint, CASE WHEN k.member_id IS NULL THEN '/admin/check-in-history' ELSE '/admin/members/' || k.member_id END
    FROM public.check_ins k WHERE k.checked_in_at >= lo AND k.checked_in_at < hi;
  ELSIF p_what = 'members' THEN RETURN QUERY
    SELECT m.id::text, m.membership_start_date::date, NULL::int, btrim(concat_ws(' ', m.first_name, m.last_name)), NULL::text, replace(m.membership_type, '_', ' '), m.status::text, 1::bigint, NULL::bigint, NULL::bigint, '/admin/members/' || m.id
    FROM public.members m WHERE m.status = 'active';
  ELSIF p_what = 'applications' THEN RETURN QUERY
    SELECT a.id::text, (a.created_at AT TIME ZONE z)::date, (extract(hour FROM a.created_at AT TIME ZONE z) * 60 + extract(minute FROM a.created_at AT TIME ZONE z))::int, btrim(concat_ws(' ', a.first_name, a.last_name)), NULL::text, replace(a.membership_plan, '_', ' '), a.status::text, 1::bigint, NULL::bigint, NULL::bigint, '/admin/applications?open=' || a.id
    FROM public.membership_applications a WHERE a.created_at >= lo AND a.created_at < hi;
  ELSIF p_what = 'applications_waiting' THEN RETURN QUERY
    SELECT a.id::text, (a.created_at AT TIME ZONE z)::date, NULL::int, btrim(concat_ws(' ', a.first_name, a.last_name)), NULL::text, replace(a.membership_plan, '_', ' '), a.status::text, 1::bigint, NULL::bigint, NULL::bigint, '/admin/applications?open=' || a.id
    FROM public.membership_applications a WHERE a.status = 'pending';
  ELSIF p_what = 'invitations' THEN RETURN QUERY
    SELECT v.id::text, (v.created_at AT TIME ZONE z)::date, NULL::int, btrim(concat_ws(' ', v.first_name, v.last_name)), NULL::text, replace(v.membership_tier, '_', ' '), v.status::text, 1::bigint, NULL::bigint, NULL::bigint, '/admin/membership-invitations'
    FROM public.membership_interest v WHERE v.created_at >= lo AND v.created_at < hi;
  ELSIF p_what = 'freezes' THEN RETURN QUERY
    SELECT f.id::text, coalesce(f.actual_start_date, f.requested_start_date)::date, NULL::int, public._founder_person(f.user_id, f.member_id, NULL), NULL::text, 'Through ' || to_char(coalesce(f.actual_end_date, f.requested_end_date)::date, 'FMMonth FMDD'), f.status::text, 1::bigint, NULL::bigint, NULL::bigint, '/admin/freeze-requests'
    FROM public.member_freezes f WHERE coalesce(f.actual_start_date, f.requested_start_date)::date <= p_to AND coalesce(f.actual_end_date, f.requested_end_date)::date >= p_from AND f.status !~* 'reject|declin|cancel|denied';
  ELSIF p_what = 'cancellations' THEN RETURN QUERY
    SELECT m.id::text, (m.records_cancelled_at AT TIME ZONE z)::date, NULL::int, btrim(concat_ws(' ', m.first_name, m.last_name)), NULL::text, replace(m.membership_type, '_', ' '), m.status::text, 1::bigint, NULL::bigint, NULL::bigint, '/admin/members/' || m.id
    FROM public.members m WHERE m.records_cancelled_at >= lo AND m.records_cancelled_at < hi;
  ELSIF p_what = 'failed_payments' THEN RETURN QUERY
    SELECT p.id::text, (p.created_at AT TIME ZONE z)::date, NULL::int, public._founder_person(NULL, p.member_id, NULL), NULL::text, coalesce(p.decline_reason, p.failure_message, 'No reason was given'), 'not paid'::text, 1::bigint, NULL::bigint, round(p.amount * 100)::bigint, CASE WHEN p.member_id IS NULL THEN '/admin/payments/failed-history?range=all' ELSE '/admin/members/' || p.member_id END
    FROM public.payment_attempts p WHERE p.status = 'failed' AND p.resolved_at IS NULL;
  ELSIF p_what = 'packages' THEN RETURN QUERY
    SELECT p.id::text, (p.purchased_at AT TIME ZONE z)::date, NULL::int, p.pack_name::text, public._founder_person(p.user_id, NULL, NULL), p.sessions_remaining || ' of ' || p.sessions_total || ' sessions left', p.status::text, 1::bigint, NULL::bigint, NULL::bigint, '/admin/pt/clients/' || p.user_id
    FROM public.pt_passes p WHERE p.purchased_at >= lo AND p.purchased_at < hi;
  ELSIF p_what = 'recovery' THEN RETURN QUERY
    SELECT u.id::text, (u.used_at AT TIME ZONE z)::date, (extract(hour FROM u.used_at AT TIME ZONE z) * 60 + extract(minute FROM u.used_at AT TIME ZONE z))::int, initcap(replace(u.amenity_type::text, '_', ' ')), public._founder_person(u.user_id, u.member_id, NULL), CASE WHEN u.duration_minutes IS NULL THEN NULL ELSE u.duration_minutes || ' minutes' END, NULL::text, 1::bigint, NULL::bigint, NULL::bigint, '/admin/members/' || u.member_id
    FROM public.amenity_usage_logs u WHERE u.used_at >= lo AND u.used_at < hi;
  ELSIF p_what = 'guests' THEN RETURN QUERY
    SELECT g.id::text, (g.used_at AT TIME ZONE z)::date, (extract(hour FROM g.used_at AT TIME ZONE z) * 60 + extract(minute FROM g.used_at AT TIME ZONE z))::int, g.guest_name::text, NULL::text, CASE WHEN coalesce(g.price_paid, 0) = 0 THEN 'Complimentary' ELSE 'Paid guest pass' END, NULL::text, 1::bigint, NULL::bigint, NULL::bigint, '/admin/guest-passes'
    FROM public.guest_passes g WHERE g.used_at >= lo AND g.used_at < hi AND g.status IN ('used','exhausted');
  ELSIF p_what = 'tickets' THEN RETURN QUERY
    SELECT t.id::text, (t.created_at AT TIME ZONE z)::date, NULL::int, e.title::text, coalesce(nullif(btrim(concat_ws(' ', t.attendee_first_name, t.attendee_last_name)), ''), nullif(btrim(concat_ws(' ', t.buyer_first_name, t.buyer_last_name)), ''), 'No name on file'), CASE WHEN t.amount_cents = 0 THEN 'Complimentary' ELSE 'Paid ticket' END, replace(t.status, '_', ' '), 1::bigint, NULL::bigint, t.amount_cents::bigint, '/events-portal/events/' || e.slug
    FROM public.event_tickets t JOIN public.events e ON e.id = t.event_id WHERE t.created_at >= lo AND t.created_at < hi AND t.status IN ('paid','checked_in');
  ELSIF p_what = 'retail' THEN RETURN QUERY
    SELECT o.id::text, (o.created_at AT TIME ZONE z)::date, NULL::int, CASE WHEN jsonb_typeof(o.order_items) = 'array' AND jsonb_array_length(o.order_items) > 0 THEN (SELECT string_agg(coalesce(x->>'name', x->>'product_name', 'Item'), ', ') FROM jsonb_array_elements(o.order_items) x) ELSE 'Shop order' END, public._founder_person(o.user_id, o.member_id, o.customer_name), replace(o.payment_method, '_', ' '), o.status::text, 1::bigint, NULL::bigint, round(o.total_amount * 100)::bigint, '/admin/merch'
    FROM public.merch_orders o WHERE o.created_at >= lo AND o.created_at < hi AND coalesce(o.status, '') !~* 'cancel|refund';
  ELSIF p_what = 'campaigns' THEN RETURN QUERY
    SELECT c.id::text, (c.sent_at AT TIME ZONE z)::date, NULL::int, c.name::text, NULL::text, CASE WHEN c.send_email AND c.send_sms THEN 'Email and text' WHEN c.send_sms THEN 'Text' ELSE 'Email' END, c.status::text, 1::bigint, NULL::bigint, NULL::bigint, '/admin/campaign-studio'
    FROM public.marketing_campaigns c WHERE c.sent_at >= lo AND c.sent_at < hi AND c.status = 'sent';
  ELSIF p_what = 'shifts' THEN RETURN QUERY
    SELECT h.id::text, h.shift_date, (extract(hour FROM h.start_time) * 60 + extract(minute FROM h.start_time))::int, coalesce(nullif(h.position, ''), nullif(replace(h.department, '_', ' '), ''), 'Shift'), CASE WHEN h.user_id IS NULL AND h.person_name IS NULL THEN 'Nobody yet' ELSE public._founder_person(h.user_id, NULL, h.person_name) END, to_char(h.start_time, 'FMHH12:MI AM') || ' to ' || to_char(h.end_time, 'FMHH12:MI AM'), NULL::text, 1::bigint, NULL::bigint, NULL::bigint, '/admin/staff-schedule?date=' || h.shift_date
    FROM public.staff_shifts h WHERE h.shift_date BETWEEN p_from AND p_to AND h.status::text = 'scheduled';
  ELSIF p_what = 'private_requests' THEN RETURN QUERY
    SELECT q.id::text, (q.created_at AT TIME ZONE z)::date, NULL::int, btrim(concat_ws(' ', q.first_name, q.last_name)), NULL::text, q.event_type::text, q.status::text, 1::bigint, NULL::bigint, NULL::bigint, '/admin/private-events?tab=requests'
    FROM public.private_event_requests q WHERE q.created_at >= lo AND q.created_at < hi;
  ELSIF p_what = 'handoffs' THEN RETURN QUERY
    SELECT x.id::text, coalesce(x.item_date, (x.created_at AT TIME ZONE z)::date), NULL::int, x.title::text, NULL::text, 'Assistant'::text, x.stage::text, 1::bigint, NULL::bigint, NULL::bigint, '/admin/founder?page=assistant'
    FROM public.founder_shared_items x WHERE x.kind = 'task' AND x.assigned = 'assistant' AND x.done_at IS NULL AND x.removed_at IS NULL AND x.revoked_at IS NULL;
  ELSIF p_what = 'agent_jobs' THEN RETURN QUERY
    SELECT g.id::text, (g.created_at AT TIME ZONE z)::date, (extract(hour FROM g.created_at AT TIME ZONE z) * 60 + extract(minute FROM g.created_at AT TIME ZONE z))::int, left(g.ask, 140), NULL::text, coalesce(g.problem, ''), g.status::text, 1::bigint, NULL::bigint, NULL::bigint, '/admin/founder?page=team&agent=' || g.agent
    FROM public.founder_agent_runs g WHERE g.created_at >= lo AND g.created_at < hi AND g.side = 'owner' AND g.removed_at IS NULL;
  ELSE RAISE EXCEPTION 'There is no list called %', p_what; END IF;
END $$;

CREATE FUNCTION public.founder_records(p_what text, p_from date DEFAULT NULL, p_to date DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE t date := (now() AT TIME ZONE 'America/Detroit')::date; a date := coalesce(p_from, t); b date := coalesce(p_to, a); v jsonb;
BEGIN
  IF public.founder_side() IS DISTINCT FROM 'owner' THEN RAISE EXCEPTION 'Owner access required'; END IF;
  IF b < a OR b - a > 366 THEN RAISE EXCEPTION 'Choose a year or less'; END IF;
  WITH r AS MATERIALIZED (SELECT * FROM public._founder_rows(p_what, a, b)), few AS (SELECT * FROM r ORDER BY day DESC, start DESC NULLS LAST, id LIMIT 2000)
  SELECT jsonb_build_object('what', p_what, 'from', a, 'to', b, 'read_at', now(), 'count', (SELECT count(*) FROM r), 'n', (SELECT coalesce(sum(n), 0) FROM r), 'places', (SELECT coalesce(sum(places), 0) FROM r), 'cents', (SELECT sum(cents) FROM r),
    'rows', coalesce((SELECT jsonb_agg(to_jsonb(few) ORDER BY day DESC, start DESC NULLS LAST, id) FROM few), '[]')) INTO v;
  RETURN v;
END $$;

/* ------------------------------------------------------------ system health: every part is read by itself, so one failure never hides the others */
CREATE FUNCTION public.founder_health() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE t date := (now() AT TIME ZONE 'America/Detroit')::date; parts jsonb := '[]'; checks jsonb := '[]'; x record; v_last timestamptz; v_n bigint; v_bad bigint; v_why text;
BEGIN
  IF public.founder_side() IS DISTINCT FROM 'owner' THEN RAISE EXCEPTION 'Owner access required'; END IF;
  -- key, table, the time column that shows it is still being written, days without one before it is worth a look (null means quiet is normal)
  FOR x IN SELECT * FROM (VALUES
      ('members', 'members', 'updated_at', 14), ('applications', 'membership_applications', 'created_at', NULL), ('invitations', 'membership_interest', 'created_at', NULL), ('freezes', 'member_freezes', 'created_at', NULL),
      ('cancellations', 'members', 'records_cancelled_at', NULL), ('classes', 'class_bookings', 'created_at', 3), ('spa', 'spa_appointments', 'created_at', 7), ('recovery', 'amenity_usage_logs', 'used_at', NULL), ('training', 'pt_appointments', 'created_at', 7),
      ('packages', 'pt_passes', 'purchased_at', NULL), ('cafe', 'cafe_orders', 'created_at', 3), ('visits', 'check_ins', 'checked_in_at', 3), ('guests', 'guest_passes', 'used_at', NULL), ('tickets', 'event_tickets', 'created_at', NULL),
      ('private_requests', 'private_event_requests', 'created_at', NULL), ('retail', 'merch_orders', 'created_at', NULL), ('campaigns', 'marketing_campaigns', 'sent_at', NULL), ('shifts', 'staff_shifts', 'created_at', NULL),
      ('handoffs', 'founder_shared_items', 'created_at', NULL)) q(key, tab, col, quiet) LOOP
    BEGIN
      EXECUTE format('SELECT max(%I)::timestamptz FROM public.%I', x.col, x.tab) INTO v_last;
      SELECT coalesce(sum(r.n), 0) INTO v_n FROM public._founder_rows(x.key, t - 6, t) r;
      parts := parts || jsonb_build_object('key', x.key, 'last', v_last, 'n', v_n, 'state', CASE WHEN v_last IS NULL THEN 'empty' WHEN x.quiet IS NOT NULL AND v_last < now() - make_interval(days => x.quiet) THEN 'look' ELSE 'ok' END, 'quiet', x.quiet);
    EXCEPTION WHEN OTHERS THEN parts := parts || jsonb_build_object('key', x.key, 'last', NULL, 'n', NULL, 'state', 'error', 'why', SQLERRM); END;
  END LOOP;

  BEGIN
    SELECT max(s.last_success_at) INTO v_last FROM public.revenue_ledger_sync_state s;
    SELECT count(*) INTO v_n FROM public._founder_rows('money', t - 6, t);
    parts := parts || jsonb_build_object('key', 'money', 'last', v_last, 'n', v_n, 'state', CASE WHEN v_last IS NULL OR v_last < now() - interval '26 hours' THEN 'look' ELSE 'ok' END);
  EXCEPTION WHEN OTHERS THEN parts := parts || jsonb_build_object('key', 'money', 'last', NULL, 'n', NULL, 'state', 'error', 'why', SQLERRM); END;
  BEGIN
    SELECT max(p.processed_at), count(*) FILTER (WHERE p.processed_at > now() - interval '7 days'), count(*) FILTER (WHERE p.processed_at > now() - interval '7 days' AND p.error_message IS NOT NULL) INTO v_last, v_n, v_bad FROM public.processed_webhook_events p;
    parts := parts || jsonb_build_object('key', 'stripe', 'last', v_last, 'n', v_n, 'bad', v_bad, 'state', CASE WHEN v_last IS NULL THEN 'empty' WHEN v_bad > 0 OR v_last < now() - interval '3 days' THEN 'look' ELSE 'ok' END);
  EXCEPTION WHEN OTHERS THEN parts := parts || jsonb_build_object('key', 'stripe', 'last', NULL, 'n', NULL, 'state', 'error', 'why', SQLERRM); END;
  BEGIN
    SELECT max(coalesce(e.sent_at, e.created_at)), count(*) FILTER (WHERE e.created_at > now() - interval '7 days'), count(*) FILTER (WHERE e.created_at > now() - interval '7 days' AND e.status = 'failed') INTO v_last, v_n, v_bad FROM public.email_audit_log e;
    parts := parts || jsonb_build_object('key', 'email', 'last', v_last, 'n', v_n, 'bad', v_bad, 'state', CASE WHEN v_last IS NULL THEN 'empty' WHEN v_bad > 0 THEN 'look' ELSE 'ok' END);
  EXCEPTION WHEN OTHERS THEN parts := parts || jsonb_build_object('key', 'email', 'last', NULL, 'n', NULL, 'state', 'error', 'why', SQLERRM); END;
  BEGIN
    SELECT max(m.created_at), count(*) FILTER (WHERE m.created_at > now() - interval '7 days'), count(*) FILTER (WHERE m.created_at > now() - interval '7 days' AND m.status::text IN ('failed','undelivered')) INTO v_last, v_n, v_bad FROM public.sms_messages m;
    parts := parts || jsonb_build_object('key', 'text', 'last', v_last, 'n', v_n, 'bad', v_bad, 'state', CASE WHEN v_last IS NULL THEN 'empty' WHEN v_bad > 0 THEN 'look' ELSE 'ok' END);
  EXCEPTION WHEN OTHERS THEN parts := parts || jsonb_build_object('key', 'text', 'last', NULL, 'n', NULL, 'state', 'error', 'why', SQLERRM); END;
  BEGIN
    SELECT max(l.at) INTO v_last FROM public.founder_log l WHERE l.about = 'checks';
    parts := parts || jsonb_build_object('key', 'checks', 'last', v_last, 'n', NULL, 'state', CASE WHEN (SELECT s.paused FROM public.founder_settings s) THEN 'paused' WHEN v_last IS NULL THEN 'empty' ELSE 'ok' END);
  EXCEPTION WHEN OTHERS THEN parts := parts || jsonb_build_object('key', 'checks', 'last', NULL, 'n', NULL, 'state', 'error', 'why', SQLERRM); END;
  FOR x IN SELECT a.key, max(r.created_at) AS last, count(r.id) FILTER (WHERE r.created_at > now() - interval '7 days') AS n, count(r.id) FILTER (WHERE r.created_at > now() - interval '7 days' AND r.status = 'failed') AS bad,
        (array_agg(r.status ORDER BY r.created_at DESC) FILTER (WHERE r.id IS NOT NULL))[1] AS latest, (array_agg(r.problem ORDER BY r.created_at DESC) FILTER (WHERE r.id IS NOT NULL))[1] AS why
      FROM public.founder_agents a LEFT JOIN public.founder_agent_runs r ON r.agent = a.key WHERE a.active GROUP BY a.key ORDER BY a.key LOOP
    parts := parts || jsonb_build_object('key', 'agent:' || x.key, 'last', x.last, 'n', x.n, 'bad', x.bad, 'why', CASE WHEN x.latest = 'failed' THEN x.why END,
      'state', CASE WHEN (SELECT s.paused FROM public.founder_settings s) THEN 'paused' WHEN x.last IS NULL THEN 'empty' WHEN x.latest = 'failed' THEN 'look' ELSE 'ok' END);
  END LOOP;

  -- Do the records agree with each other?
  BEGIN
    SELECT count(*) INTO v_n FROM public.class_sessions c WHERE c.session_date BETWEEN t - 28 AND t + 14 AND NOT c.is_cancelled AND NOT c.is_hidden
      AND c.current_enrollment <> (SELECT count(*) FROM public.class_bookings b WHERE b.session_id = c.id AND b.status::text IN ('confirmed','completed','no_show')) AND c.current_enrollment <> (SELECT count(*) FROM public.class_bookings b WHERE b.session_id = c.id AND b.status::text IN ('confirmed','completed'));
    checks := checks || jsonb_build_object('key', 'class_counts', 'n', v_n);
  EXCEPTION WHEN OTHERS THEN checks := checks || jsonb_build_object('key', 'class_counts', 'n', NULL, 'why', SQLERRM); END;
  BEGIN
    SELECT count(*) INTO v_n FROM (SELECT 1 FROM public.cafe_orders o WHERE o.payment_intent_id IS NOT NULL AND o.created_at > now() - interval '28 days' AND o.status IN ('completed','ready','preparing') GROUP BY o.payment_intent_id HAVING count(*) > 1) d;
    checks := checks || jsonb_build_object('key', 'cafe_twice', 'n', v_n);
  EXCEPTION WHEN OTHERS THEN checks := checks || jsonb_build_object('key', 'cafe_twice', 'n', NULL, 'why', SQLERRM); END;
  BEGIN
    SELECT count(*) INTO v_n FROM public.spa_appointments s WHERE s.appointment_date BETWEEN t - 28 AND t - 1 AND s.status IN ('confirmed','scheduled','pending');
    checks := checks || jsonb_build_object('key', 'spa_open', 'n', v_n);
  EXCEPTION WHEN OTHERS THEN checks := checks || jsonb_build_object('key', 'spa_open', 'n', NULL, 'why', SQLERRM); END;
  BEGIN
    SELECT count(*) INTO v_n FROM public.check_ins k WHERE k.checked_in_at > now() - interval '28 days' AND EXISTS (SELECT 1 FROM public.check_ins j WHERE j.member_id = k.member_id AND j.id <> k.id AND j.checked_in_at <= k.checked_in_at AND j.checked_in_at > k.checked_in_at - interval '5 minutes' AND (j.checked_in_at, j.id) < (k.checked_in_at, k.id));
    checks := checks || jsonb_build_object('key', 'visits_twice', 'n', v_n);
  EXCEPTION WHEN OTHERS THEN checks := checks || jsonb_build_object('key', 'visits_twice', 'n', NULL, 'why', SQLERRM); END;

  RETURN jsonb_build_object('at', now(), 'parts', parts, 'checks', checks, 'problems', coalesce((SELECT jsonb_agg(jsonb_build_object('at', l.at, 'what', l.what, 'where', l.about_id) ORDER BY l.at DESC) FROM (SELECT * FROM public.founder_log WHERE about = 'problem' AND at > now() - interval '7 days' ORDER BY at DESC LIMIT 20) l), '[]'));
END $$;

-- A page or a request that failed while the owner was using the dashboard. The address is kept without anything after "?", so no name is stored.
CREATE FUNCTION public.founder_note_problem(p_where text, p_what text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE w text := left(split_part(split_part(btrim(coalesce(p_where, '')), '?', 1), '#', 1), 200);
BEGIN
  IF public.founder_side() IS DISTINCT FROM 'owner' THEN RAISE EXCEPTION 'Owner access required'; END IF;
  IF w = '' OR p_what NOT IN ('page not found','did not load') THEN RAISE EXCEPTION 'Nothing to note'; END IF;
  IF EXISTS (SELECT 1 FROM public.founder_log WHERE about = 'problem' AND about_id = w AND what = p_what AND at > now() - interval '1 hour') THEN RETURN; END IF;
  INSERT INTO public.founder_log (side, about, about_id, what) VALUES ('owner', 'problem', w, p_what);
END $$;

REVOKE ALL ON FUNCTION public._founder_person(uuid,uuid,text), public._founder_rows(text,date,date), public.founder_records(text,date,date), public.founder_health(), public.founder_note_problem(text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.founder_records(text,date,date), public.founder_health(), public.founder_note_problem(text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public._founder_person(uuid,uuid,text), public._founder_rows(text,date,date), public.founder_records(text,date,date), public.founder_health(), public.founder_note_problem(text,text) TO service_role;
