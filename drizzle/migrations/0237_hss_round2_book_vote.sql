CREATE OR REPLACE FUNCTION public.hss_prevent_book_voting()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.event_slug LIKE 'hss-book-%' AND OLD.event_slug <> 'hss-book-vote-2027-01' THEN
    RAISE EXCEPTION 'That Higher Self Society vote is closed.';
  END IF;
  IF NEW.event_slug LIKE 'hss-book-%' THEN
    IF NEW.event_slug <> 'hss-book-vote-2027-01' OR now() >= '2026-12-19T04:59:59Z'::timestamptz THEN
      RAISE EXCEPTION 'Higher Self Society book voting is closed.';
    END IF;
    IF NEW.option_key NOT IN ('power_of_now','the_one_thing','the_alchemist','seven_habits','four_agreements','dopamine_nation','pivot_year','breaking_the_habit','atomic_habits','mountain_is_you') THEN
      RAISE EXCEPTION 'That book is not on the ballot.';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP POLICY "Society book vote requires roster" ON public.event_votes;
DROP POLICY "Society book vote update requires roster" ON public.event_votes;
CREATE POLICY "Society book vote requires roster" ON public.event_votes AS RESTRICTIVE
  FOR INSERT TO authenticated
  WITH CHECK (event_slug NOT LIKE 'hss-book-%' OR (event_slug = 'hss-book-vote-2027-01' AND public.is_society_roster_member(auth.uid()) AND now() < '2026-12-19T04:59:59Z'::timestamptz));
CREATE POLICY "Society book vote update requires roster" ON public.event_votes AS RESTRICTIVE
  FOR UPDATE TO authenticated
  USING (event_slug NOT LIKE 'hss-book-%' OR (event_slug = 'hss-book-vote-2027-01' AND public.is_society_roster_member(auth.uid()) AND now() < '2026-12-19T04:59:59Z'::timestamptz))
  WITH CHECK (event_slug NOT LIKE 'hss-book-%' OR (event_slug = 'hss-book-vote-2027-01' AND public.is_society_roster_member(auth.uid()) AND now() < '2026-12-19T04:59:59Z'::timestamptz));