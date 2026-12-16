
CREATE TABLE public.checkout_outreach_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL CHECK (category IN ('event','spa','class','pt','membership','other')),
  override_kind text CHECK (override_kind IN ('event','spa_service')),
  override_id uuid,
  label text,
  enabled boolean NOT NULL DEFAULT false,
  image_url text,
  step1_subject text NOT NULL DEFAULT '',
  step1_body text NOT NULL DEFAULT '',
  step1_button text NOT NULL DEFAULT '',
  step2_subject text NOT NULL DEFAULT '',
  step2_body text NOT NULL DEFAULT '',
  step2_button text NOT NULL DEFAULT '',
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((override_kind IS NULL) = (override_id IS NULL))
);
CREATE UNIQUE INDEX checkout_outreach_templates_one_per_target
  ON public.checkout_outreach_templates (category, coalesce(override_id, '00000000-0000-0000-0000-000000000000'::uuid));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.checkout_outreach_templates TO authenticated;
GRANT ALL ON public.checkout_outreach_templates TO service_role;
ALTER TABLE public.checkout_outreach_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins view outreach wording" ON public.checkout_outreach_templates FOR SELECT TO authenticated
  USING ((select public.has_any_role((select auth.uid()), ARRAY['super_admin','admin','manager']::public.app_role[])));
CREATE POLICY "Admins add outreach wording" ON public.checkout_outreach_templates FOR INSERT TO authenticated
  WITH CHECK (override_id IS NOT NULL AND (select public.has_any_role((select auth.uid()), ARRAY['super_admin','admin','manager']::public.app_role[])));
CREATE POLICY "Admins edit outreach wording" ON public.checkout_outreach_templates FOR UPDATE TO authenticated
  USING ((select public.has_any_role((select auth.uid()), ARRAY['super_admin','admin','manager']::public.app_role[])))
  WITH CHECK ((select public.has_any_role((select auth.uid()), ARRAY['super_admin','admin','manager']::public.app_role[])));
CREATE POLICY "Admins remove custom outreach wording" ON public.checkout_outreach_templates FOR DELETE TO authenticated
  USING (override_id IS NOT NULL AND (select public.has_any_role((select auth.uid()), ARRAY['super_admin','admin','manager']::public.app_role[])));

CREATE OR REPLACE FUNCTION public.checkout_outreach_template_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $fn$
BEGIN
  IF NEW.enabled AND (btrim(NEW.step1_subject) = '' OR btrim(NEW.step1_body) = '' OR btrim(NEW.step1_button) = '') THEN
    RAISE EXCEPTION 'Add the subject, note and button words for the first follow-up before switching this on';
  END IF;
  IF TG_OP = 'UPDATE' AND (NEW.category <> OLD.category OR NEW.override_id IS DISTINCT FROM OLD.override_id OR NEW.override_kind IS DISTINCT FROM OLD.override_kind) THEN
    RAISE EXCEPTION 'The category of saved wording cannot be changed';
  END IF;
  NEW.updated_at := now();
  NEW.updated_by := coalesce(auth.uid(), NEW.updated_by);
  RETURN NEW;
END $fn$;
CREATE TRIGGER checkout_outreach_templates_guard BEFORE INSERT OR UPDATE ON public.checkout_outreach_templates
FOR EACH ROW EXECUTE FUNCTION public.checkout_outreach_template_guard();

INSERT INTO public.checkout_outreach_templates (category) VALUES ('event'),('spa'),('class'),('pt'),('membership'),('other');

CREATE TABLE public.checkout_outreach_journeys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL CHECK (category IN ('event','spa','class','pt','membership','other')),
  source_table text NOT NULL,
  source_id uuid,
  item_key text NOT NULL,
  item_kind text,
  item_id uuid,
  item_name text,
  email text NOT NULL,
  user_id uuid,
  first_name text,
  state text NOT NULL DEFAULT 'unfinished' CHECK (state IN ('unfinished','failed_payment','pending_payment','completed','suppressed')),
  suppress_reason text,
  attempts integer NOT NULL DEFAULT 1,
  started_at timestamptz NOT NULL DEFAULT now(),
  last_attempt_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  completed_after_outreach boolean NOT NULL DEFAULT false,
  payment_intent_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX checkout_outreach_journeys_key_idx ON public.checkout_outreach_journeys (category, item_key, email, started_at DESC);
CREATE INDEX checkout_outreach_journeys_list_idx ON public.checkout_outreach_journeys (started_at DESC, id);
CREATE INDEX checkout_outreach_journeys_user_idx ON public.checkout_outreach_journeys (user_id);
GRANT SELECT ON public.checkout_outreach_journeys TO authenticated;
GRANT ALL ON public.checkout_outreach_journeys TO service_role;
ALTER TABLE public.checkout_outreach_journeys ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins view unfinished checkouts" ON public.checkout_outreach_journeys FOR SELECT TO authenticated
  USING ((select public.has_any_role((select auth.uid()), ARRAY['super_admin','admin','manager']::public.app_role[])));

CREATE TABLE public.checkout_outreach_sends (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  journey_id uuid NOT NULL REFERENCES public.checkout_outreach_journeys(id) ON DELETE CASCADE,
  step smallint NOT NULL CHECK (step IN (1, 2)),
  due_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','sent','skipped','failed')),
  skip_reason text,
  subject text,
  sent_at timestamptz,
  processed_at timestamptz,
  provider_message_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (journey_id, step)
);
GRANT SELECT ON public.checkout_outreach_sends TO authenticated;
GRANT ALL ON public.checkout_outreach_sends TO service_role;
ALTER TABLE public.checkout_outreach_sends ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins view checkout follow-ups" ON public.checkout_outreach_sends FOR SELECT TO authenticated
  USING ((select public.has_any_role((select auth.uid()), ARRAY['super_admin','admin','manager']::public.app_role[])));

-- The wording that applies: this event's or treatment's own wording when it is on, otherwise the category's.
CREATE OR REPLACE FUNCTION public.checkout_outreach_template_for(_category text, _item_id uuid)
RETURNS public.checkout_outreach_templates
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $fn$
  SELECT t.* FROM public.checkout_outreach_templates t
  WHERE t.category = _category AND t.enabled
    AND (t.override_id IS NULL OR t.override_id = _item_id)
  ORDER BY (t.override_id IS NOT NULL) DESC
  LIMIT 1
$fn$;
REVOKE ALL ON FUNCTION public.checkout_outreach_template_for(text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.checkout_outreach_template_for(text, uuid) TO service_role;

-- One-time, self-removing timer for one follow-up.
CREATE OR REPLACE FUNCTION public.arm_checkout_outreach_send(_id uuid, _at timestamptz)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  t timestamp := greatest(_at, now() + interval '2 minutes') AT TIME ZONE 'UTC';
  job text := 'co-out-' || _id::text;
BEGIN
  PERFORM cron.schedule(job,
    format('%s %s %s %s *', extract(minute from t)::int, extract(hour from t)::int, extract(day from t)::int, extract(month from t)::int),
    format($c$select cron.unschedule(%L); select net.http_post(url:='https://cqzmrdzwgsujgbjqpoxh.supabase.co/functions/v1/checkout-outreach', headers:=jsonb_build_object('Content-Type','application/json','x-internal-token',public.internal_task_token()), body:=jsonb_build_object('action','run','send_id',%L), timeout_milliseconds:=60000);$c$, job, _id::text));
END $fn$;
REVOKE ALL ON FUNCTION public.arm_checkout_outreach_send(uuid, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.arm_checkout_outreach_send(uuid, timestamptz) TO service_role;

-- Records an unfinished checkout. Repeated attempts for the same thing join the open journey instead of starting another.
CREATE OR REPLACE FUNCTION public.record_unfinished_checkout(
  _category text, _source_table text, _source_id uuid, _item_key text, _item_kind text, _item_id uuid,
  _item_name text, _email text, _user_id uuid, _first_name text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  e text := lower(btrim(coalesce(_email, '')));
  j public.checkout_outreach_journeys;
  _jid uuid; _sid uuid; _due timestamptz := now() + interval '2 hours';
  _has_wording boolean;
BEGIN
  IF e = '' OR position('@' in e) = 0 OR coalesce(_item_key, '') = '' THEN RETURN NULL; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('co-out:' || _category || ':' || _item_key || ':' || e));
  SELECT * INTO j FROM public.checkout_outreach_journeys
   WHERE category = _category AND item_key = _item_key AND email = e
   ORDER BY started_at DESC LIMIT 1;
  IF FOUND AND j.state <> 'completed' AND j.started_at > now() - interval '14 days' THEN
    UPDATE public.checkout_outreach_journeys
       SET attempts = attempts + 1, last_attempt_at = now(), source_id = coalesce(_source_id, source_id),
           source_table = _source_table, user_id = coalesce(_user_id, user_id), first_name = coalesce(nullif(btrim(_first_name), ''), first_name)
     WHERE id = j.id;
    RETURN j.id;
  END IF;
  INSERT INTO public.checkout_outreach_journeys (category, source_table, source_id, item_key, item_kind, item_id, item_name, email, user_id, first_name)
  VALUES (_category, _source_table, _source_id, _item_key, _item_kind, _item_id, _item_name, e, _user_id, nullif(btrim(coalesce(_first_name, '')), ''))
  RETURNING id INTO _jid;
  SELECT EXISTS (SELECT 1 FROM public.checkout_outreach_template_for(_category, _item_id) t WHERE t.id IS NOT NULL) INTO _has_wording;
  IF _has_wording THEN
    INSERT INTO public.checkout_outreach_sends (journey_id, step, due_at) VALUES (_jid, 1, _due) RETURNING id INTO _sid;
    PERFORM public.arm_checkout_outreach_send(_sid, _due);
  ELSE
    INSERT INTO public.checkout_outreach_sends (journey_id, step, due_at, status, skip_reason, processed_at)
    VALUES (_jid, 1, _due, 'skipped', 'category_off', now());
  END IF;
  RETURN _jid;
END $fn$;
REVOKE ALL ON FUNCTION public.record_unfinished_checkout(text, text, uuid, text, text, uuid, text, text, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_unfinished_checkout(text, text, uuid, text, text, uuid, text, text, uuid, text) TO service_role;

-- The person paid or booked: close the journey and cancel anything still waiting.
CREATE OR REPLACE FUNCTION public.complete_checkout_outreach(_category text, _item_key text, _email text, _user_id uuid, _payment_intent text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  e text := lower(btrim(coalesce(_email, '')));
  r record; s record;
BEGIN
  FOR r IN
    SELECT id FROM public.checkout_outreach_journeys
     WHERE category = _category AND item_key = _item_key AND state <> 'completed'
       AND ((e <> '' AND email = e) OR (_user_id IS NOT NULL AND user_id = _user_id))
  LOOP
    FOR s IN SELECT id FROM public.checkout_outreach_sends WHERE journey_id = r.id AND status = 'scheduled' LOOP
      PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'co-out-' || s.id::text;
      UPDATE public.checkout_outreach_sends SET status = 'skipped', skip_reason = 'completed', processed_at = now() WHERE id = s.id;
    END LOOP;
    UPDATE public.checkout_outreach_journeys
       SET state = 'completed', suppress_reason = NULL, completed_at = now(),
           payment_intent_id = coalesce(_payment_intent, payment_intent_id),
           completed_after_outreach = EXISTS (SELECT 1 FROM public.checkout_outreach_sends x WHERE x.journey_id = r.id AND x.status = 'sent')
     WHERE id = r.id;
  END LOOP;
END $fn$;
REVOKE ALL ON FUNCTION public.complete_checkout_outreach(text, text, text, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_checkout_outreach(text, text, text, uuid, text) TO service_role;

-- Event reservations (replaces the event-only reminder).
CREATE OR REPLACE FUNCTION public.track_unfinished_event_reservation()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
BEGIN
  BEGIN
    IF NEW.status = 'pending' AND TG_OP = 'INSERT' THEN
      PERFORM public.record_unfinished_checkout('event', 'event_tickets', NEW.id, NEW.event_id::text, 'event', NEW.event_id,
        (SELECT title FROM public.events WHERE id = NEW.event_id), NEW.buyer_email, NEW.user_id, NEW.buyer_first_name);
    ELSIF NEW.status = 'paid' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'paid') THEN
      PERFORM public.complete_checkout_outreach('event', NEW.event_id::text, NEW.buyer_email, NEW.user_id, NEW.stripe_payment_intent_id);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'checkout outreach (event) skipped: %', SQLERRM;
  END;
  RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION public.track_unfinished_event_reservation() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS event_tickets_track_unfinished_reservation ON public.event_tickets;
CREATE TRIGGER event_tickets_track_unfinished_reservation
AFTER INSERT OR UPDATE OF status ON public.event_tickets
FOR EACH ROW EXECUTE FUNCTION public.track_unfinished_event_reservation();

-- Class passes and Seasonal Edit class packages.
CREATE OR REPLACE FUNCTION public.track_unfinished_class_pass_checkout()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE
  _cat text := CASE WHEN NEW.product_kind IN ('class_pass','seasonal_class_pack') THEN 'class' ELSE 'other' END;
  _key text := coalesce(NEW.product_kind, 'class_pass') || ':' || coalesce(NEW.pass_type, NEW.category, '');
BEGIN
  BEGIN
    IF NEW.status = 'pending' AND TG_OP = 'INSERT' THEN
      PERFORM public.record_unfinished_checkout(_cat, 'pending_class_pass_checkouts', NEW.id, _key, NEW.product_kind, NULL,
        NULL, NEW.email, NEW.user_id, split_part(coalesce(NEW.name, ''), ' ', 1));
    ELSIF NEW.status IN ('completed','recovered') AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status) THEN
      PERFORM public.complete_checkout_outreach(_cat, _key, NEW.email, NEW.user_id, NEW.stripe_payment_intent_id);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'checkout outreach (class) skipped: %', SQLERRM;
  END;
  RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION public.track_unfinished_class_pass_checkout() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER pending_class_pass_checkouts_outreach
AFTER INSERT OR UPDATE OF status ON public.pending_class_pass_checkouts
FOR EACH ROW EXECUTE FUNCTION public.track_unfinished_class_pass_checkout();

-- Online spa bookings.
CREATE OR REPLACE FUNCTION public.track_unfinished_spa_checkout()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
BEGIN
  BEGIN
    IF NEW.service_id IS NULL THEN RETURN NEW; END IF;
    IF NEW.status = 'pending' AND TG_OP = 'INSERT' THEN
      PERFORM public.record_unfinished_checkout('spa', 'spa_guest_checkouts', NEW.id, NEW.service_id::text, 'spa_service', NEW.service_id,
        (SELECT name FROM public.spa_services WHERE id = NEW.service_id), NEW.guest_email, NEW.user_id, split_part(coalesce(NEW.guest_name, ''), ' ', 1));
    ELSIF NEW.status = 'booked' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'booked') THEN
      PERFORM public.complete_checkout_outreach('spa', NEW.service_id::text, NEW.guest_email, NEW.user_id, NEW.payment_intent_id);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'checkout outreach (spa) skipped: %', SQLERRM;
  END;
  RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION public.track_unfinished_spa_checkout() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER spa_guest_checkouts_outreach
AFTER INSERT OR UPDATE OF status ON public.spa_guest_checkouts
FOR EACH ROW EXECUTE FUNCTION public.track_unfinished_spa_checkout();

-- Online gift card purchases.
CREATE OR REPLACE FUNCTION public.track_unfinished_gift_card_checkout()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
DECLARE _key text := 'gift:' || coalesce(NEW.gift_offer_id::text, 'card');
BEGIN
  BEGIN
    IF coalesce(NEW.purchase_source, '') <> 'online' THEN RETURN NEW; END IF;
    IF NEW.status = 'pending' AND TG_OP = 'INSERT' THEN
      PERFORM public.record_unfinished_checkout('other', 'gift_cards', NEW.id, _key, 'gift_card', NULL,
        coalesce(nullif(NEW.service_label, ''), 'Gift card'), NEW.purchaser_email, NEW.purchaser_user_id, split_part(coalesce(NEW.purchaser_name, ''), ' ', 1));
    ELSIF TG_OP = 'UPDATE' AND OLD.status = 'pending' AND NEW.status NOT IN ('pending','cancelled','void','voided') THEN
      PERFORM public.complete_checkout_outreach('other', _key, NEW.purchaser_email, NEW.purchaser_user_id, NEW.stripe_payment_intent_id);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'checkout outreach (gift) skipped: %', SQLERRM;
  END;
  RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION public.track_unfinished_gift_card_checkout() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER gift_cards_outreach
AFTER INSERT OR UPDATE OF status ON public.gift_cards
FOR EACH ROW EXECUTE FUNCTION public.track_unfinished_gift_card_checkout();

-- Membership application attempts.
CREATE OR REPLACE FUNCTION public.track_unfinished_application_attempt()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $fn$
BEGIN
  BEGIN
    IF TG_OP = 'INSERT' AND NEW.status = 'pending' THEN
      PERFORM public.record_unfinished_checkout('membership', 'application_submit_attempts', NEW.id, 'application', 'application', NULL,
        'Membership application', NEW.email, NULL, NEW.first_name);
    ELSIF TG_OP = 'UPDATE' AND NEW.status = 'succeeded' AND OLD.status IS DISTINCT FROM 'succeeded' THEN
      PERFORM public.complete_checkout_outreach('membership', 'application', NEW.email, NULL, NULL);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'checkout outreach (membership) skipped: %', SQLERRM;
  END;
  RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION public.track_unfinished_application_attempt() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER application_submit_attempts_outreach
AFTER INSERT OR UPDATE OF status ON public.application_submit_attempts
FOR EACH ROW EXECUTE FUNCTION public.track_unfinished_application_attempt();

-- Staff list: unfinished checkouts with their follow-up history, opens and clicks.
CREATE OR REPLACE FUNCTION public.checkout_outreach_list(_category text, _state text, _limit integer, _offset integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $fn$
DECLARE v jsonb;
BEGIN
  IF NOT public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager']::public.app_role[]) THEN
    RAISE EXCEPTION 'Only admins and managers can see unfinished checkouts';
  END IF;
  SELECT coalesce(jsonb_agg(row_to_json(x) ORDER BY x.started_at DESC, x.id), '[]'::jsonb) INTO v FROM (
    SELECT j.id, j.category, j.item_name, j.item_kind, j.email, j.first_name, j.state, j.suppress_reason, j.attempts,
           j.started_at, j.last_attempt_at, j.completed_at, j.completed_after_outreach,
           (SELECT coalesce(sum(l.gross_cents), 0) FROM public.revenue_ledger l
             WHERE j.completed_after_outreach AND j.payment_intent_id IS NOT NULL AND l.stripe_payment_intent_id = j.payment_intent_id AND l.kind = 'sale') AS recovered_cents,
           (SELECT coalesce(jsonb_agg(jsonb_build_object('step', s.step, 'status', s.status, 'due_at', s.due_at, 'sent_at', s.sent_at, 'skip_reason', s.skip_reason, 'subject', s.subject,
               'events', (SELECT coalesce(jsonb_object_agg(e.event, e.first_at), '{}'::jsonb) FROM public.marketing_email_events e WHERE e.campaign_id = s.id)) ORDER BY s.step), '[]'::jsonb)
              FROM public.checkout_outreach_sends s WHERE s.journey_id = j.id) AS sends
    FROM public.checkout_outreach_journeys j
    WHERE (_category IS NULL OR j.category = _category) AND (_state IS NULL OR j.state = _state)
    ORDER BY j.started_at DESC, j.id
    LIMIT least(greatest(coalesce(_limit, 50), 1), 200) OFFSET greatest(coalesce(_offset, 0), 0)
  ) x;
  RETURN v;
END $fn$;
REVOKE ALL ON FUNCTION public.checkout_outreach_list(text, text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.checkout_outreach_list(text, text, integer, integer) TO authenticated, service_role;

-- Staff totals. Recovered revenue comes only from the revenue records.
CREATE OR REPLACE FUNCTION public.checkout_outreach_overview()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $fn$
DECLARE v jsonb;
BEGIN
  IF NOT public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager']::public.app_role[]) THEN
    RAISE EXCEPTION 'Only admins and managers can see unfinished checkouts';
  END IF;
  SELECT jsonb_build_object(
    'unfinished', (SELECT count(*) FROM public.checkout_outreach_journeys WHERE state = 'unfinished'),
    'declined', (SELECT count(*) FROM public.checkout_outreach_journeys WHERE state = 'failed_payment'),
    'in_progress', (SELECT count(*) FROM public.checkout_outreach_journeys WHERE state = 'pending_payment'),
    'skipped', (SELECT count(*) FROM public.checkout_outreach_journeys WHERE state = 'suppressed'),
    'completed', (SELECT count(*) FROM public.checkout_outreach_journeys WHERE state = 'completed'),
    'completed_after_outreach', (SELECT count(*) FROM public.checkout_outreach_journeys WHERE completed_after_outreach),
    'scheduled', (SELECT count(*) FROM public.checkout_outreach_sends WHERE status = 'scheduled'),
    'sent', (SELECT count(*) FROM public.checkout_outreach_sends WHERE status = 'sent'),
    'failed', (SELECT count(*) FROM public.checkout_outreach_sends WHERE status = 'failed'),
    'bounced', (SELECT count(DISTINCT s.id) FROM public.checkout_outreach_sends s JOIN public.marketing_email_events e ON e.campaign_id = s.id AND e.event = 'bounced'),
    'opened', (SELECT count(DISTINCT s.id) FROM public.checkout_outreach_sends s JOIN public.marketing_email_events e ON e.campaign_id = s.id AND e.event = 'opened'),
    'clicked', (SELECT count(DISTINCT s.id) FROM public.checkout_outreach_sends s JOIN public.marketing_email_events e ON e.campaign_id = s.id AND e.event = 'clicked'),
    'unsubscribed', (SELECT count(*) FROM public.checkout_outreach_sends WHERE skip_reason = 'unsubscribed_or_blocked'),
    'recovered_cents', (SELECT coalesce(sum(l.gross_cents), 0) FROM public.checkout_outreach_journeys j
        JOIN public.revenue_ledger l ON l.stripe_payment_intent_id = j.payment_intent_id AND l.kind = 'sale'
        WHERE j.completed_after_outreach AND j.payment_intent_id IS NOT NULL)
  ) INTO v;
  RETURN v;
END $fn$;
REVOKE ALL ON FUNCTION public.checkout_outreach_overview() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.checkout_outreach_overview() TO authenticated, service_role;

COMMENT ON TABLE public.event_checkout_reminders IS 'DEPRECATED: replaced by checkout_outreach_journeys and checkout_outreach_sends';
COMMENT ON TABLE public.event_checkout_reminder_settings IS 'DEPRECATED: replaced by checkout_outreach_templates.enabled';
COMMENT ON COLUMN public.pending_class_pass_checkouts.reminders_sent IS 'DEPRECATED: follow-ups are recorded in checkout_outreach_sends';
