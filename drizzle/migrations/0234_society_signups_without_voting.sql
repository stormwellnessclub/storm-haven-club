CREATE OR REPLACE FUNCTION public.hss_enforce_signup_close()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF COALESCE(NEW.source, 'self') = 'self' AND NOT EXISTS (
    SELECT 1 FROM public.events e WHERE e.series_key = 'higher-self-society'
    AND e.round_key = 'round-2' AND e.status = 'on_sale'
    AND now() < e.starts_at
    AND (e.rsvp_closes_at IS NULL OR now() <= e.rsvp_closes_at)
  ) THEN RAISE EXCEPTION 'Higher Self Society sign-ups are closed.'; END IF;
  RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.hss_prevent_book_voting()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.event_slug LIKE 'hss-book-%' OR (TG_OP = 'UPDATE' AND OLD.event_slug LIKE 'hss-book-%') THEN
    RAISE EXCEPTION 'Higher Self Society accepts book recommendations, not votes.';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER hss_no_new_book_votes BEFORE INSERT OR UPDATE ON public.event_votes
FOR EACH ROW EXECUTE FUNCTION public.hss_prevent_book_voting();