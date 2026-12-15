ALTER TABLE public.events ADD COLUMN IF NOT EXISTS signup_closes_at timestamptz;
COMMENT ON COLUMN public.events.signup_closes_at IS 'Higher Self Society: last moment for new self sign-ups for this round; replies still follow rsvp_closes_at.';

CREATE OR REPLACE FUNCTION public.hss_enforce_signup_close()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  -- People already on the list may keep updating their own row (recommendations) after sign-ups close.
  IF TG_OP = 'UPDATE' AND coalesce(OLD.status,'active') <> 'removed' THEN RETURN NEW; END IF;
  IF COALESCE(NEW.source, 'self') = 'self' AND NOT EXISTS (
    SELECT 1 FROM public.events e WHERE e.series_key = 'higher-self-society'
    AND e.round_key = 'round-3' AND e.status = 'on_sale'
    AND now() < e.starts_at
    AND (e.signup_closes_at IS NULL OR now() <= e.signup_closes_at)
  ) THEN RAISE EXCEPTION 'Higher Self Society sign-ups are closed.'; END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.submit_higher_self_society_interest(_themes text[], _preferred_rhythm text, _book_suggestion text, _book_reason text, _guest_requested boolean, _guest_name text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE m record; _guest_ok boolean;
  _book text := nullif(trim(left(coalesce(_book_suggestion,''),300)),'');
  _why text := nullif(trim(left(coalesce(_book_reason,''),1000)),'');
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Please sign in'; END IF;
  SELECT * INTO m FROM members
   WHERE (user_id = auth.uid() OR lower(email) = lower((SELECT email FROM auth.users WHERE id = auth.uid())))
     AND status IN ('active','frozen','past_due')
   ORDER BY (user_id = auth.uid()) DESC LIMIT 1;
  IF m IS NULL AND public.has_staff_event_access(auth.uid()) THEN
    INSERT INTO public.higher_self_society_interest AS h (user_id,full_name,email,membership_type,themes,preferred_rhythm,book_suggestion,book_reason,guest_requested,guest_status,joined_round_key,joined_round_at)
    SELECT p.user_id,trim(p.first_name||' '||p.last_name),p.email,'Staff',coalesce(_themes,'{}'),_preferred_rhythm,_book,_why,false,'none','round-3',now() FROM public.profiles p WHERE p.user_id=auth.uid()
    ON CONFLICT(user_id) DO UPDATE SET
      book_suggestion = CASE WHEN excluded.book_suggestion IS NULL THEN h.book_suggestion
        WHEN coalesce(h.book_suggestion,'') = '' THEN excluded.book_suggestion
        WHEN position(lower(excluded.book_suggestion) in lower(h.book_suggestion)) > 0 THEN h.book_suggestion
        ELSE h.book_suggestion || ' · ' || excluded.book_suggestion END,
      book_reason = coalesce(excluded.book_reason, h.book_reason),
      updated_at = now();
    RETURN jsonb_build_object('success',true,'guest_allowed',false);
  END IF;
  IF m IS NULL THEN RAISE EXCEPTION 'The Higher Self Society is reserved for Storm Wellness Club members'; END IF;
  _guest_ok := coalesce(m.is_founding_member,false) OR m.membership_type ILIKE '%diamond%';
  INSERT INTO higher_self_society_interest AS h (user_id, member_id, full_name, email, membership_type, is_founding,
    themes, preferred_rhythm, book_suggestion, book_reason, guest_requested, guest_name, guest_status, joined_round_key, joined_round_at)
  VALUES (auth.uid(), m.id, trim(m.first_name||' '||m.last_name), m.email, m.membership_type, coalesce(m.is_founding_member,false),
    coalesce(_themes,'{}'), _preferred_rhythm, _book, _why,
    _guest_ok AND coalesce(_guest_requested,false), CASE WHEN _guest_ok AND _guest_requested THEN left(_guest_name,120) END,
    CASE WHEN _guest_ok AND _guest_requested THEN 'pending' ELSE 'none' END, 'round-3', now())
  ON CONFLICT (user_id) DO UPDATE SET themes = excluded.themes, preferred_rhythm = excluded.preferred_rhythm,
    book_suggestion = CASE WHEN excluded.book_suggestion IS NULL THEN h.book_suggestion
      WHEN coalesce(h.book_suggestion,'') = '' THEN excluded.book_suggestion
      WHEN position(lower(excluded.book_suggestion) in lower(h.book_suggestion)) > 0 THEN h.book_suggestion
      ELSE h.book_suggestion || ' · ' || excluded.book_suggestion END,
    book_reason = coalesce(excluded.book_reason, h.book_reason),
    guest_requested = excluded.guest_requested, guest_name = excluded.guest_name,
    guest_status = CASE WHEN excluded.guest_requested AND h.guest_status IN ('approved','declined') THEN h.guest_status ELSE excluded.guest_status END,
    membership_type = excluded.membership_type, is_founding = excluded.is_founding,
    updated_at = now();
  RETURN jsonb_build_object('success', true, 'guest_allowed', _guest_ok);
END $function$;

CREATE OR REPLACE FUNCTION public.hss_prevent_book_voting()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.event_slug LIKE 'hss-book-%' AND OLD.event_slug <> 'hss-book-vote-2027-02' THEN
    RAISE EXCEPTION 'That Higher Self Society vote is closed.';
  END IF;
  IF NEW.event_slug LIKE 'hss-book-%' THEN
    IF NEW.event_slug <> 'hss-book-vote-2027-02' OR now() >= '2027-01-10T04:59:59Z'::timestamptz THEN
      RAISE EXCEPTION 'Higher Self Society book voting is closed.';
    END IF;
    IF NEW.option_key NOT IN ('ask_and_it_is_given','super_attractor','power_of_awareness','you_are_a_badass','the_magic','seat_of_the_soul','cant_hurt_me',
      'pivot_year','four_agreements','dopamine_nation','the_one_thing','the_alchemist','seven_habits','atomic_habits','mountain_is_you','breaking_the_habit') THEN
      RAISE EXCEPTION 'That book is not on the ballot.';
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP POLICY "Society book vote requires roster" ON public.event_votes;
DROP POLICY "Society book vote update requires roster" ON public.event_votes;
CREATE POLICY "Society book vote requires roster" ON public.event_votes AS RESTRICTIVE
  FOR INSERT TO authenticated
  WITH CHECK (event_slug NOT LIKE 'hss-book-%' OR (event_slug = 'hss-book-vote-2027-02' AND public.is_society_roster_member(auth.uid()) AND now() < '2027-01-10T04:59:59Z'::timestamptz));
CREATE POLICY "Society book vote update requires roster" ON public.event_votes AS RESTRICTIVE
  FOR UPDATE TO authenticated
  USING (event_slug NOT LIKE 'hss-book-%' OR (event_slug = 'hss-book-vote-2027-02' AND public.is_society_roster_member(auth.uid()) AND now() < '2027-01-10T04:59:59Z'::timestamptz))
  WITH CHECK (event_slug NOT LIKE 'hss-book-%' OR (event_slug = 'hss-book-vote-2027-02' AND public.is_society_roster_member(auth.uid()) AND now() < '2027-01-10T04:59:59Z'::timestamptz));