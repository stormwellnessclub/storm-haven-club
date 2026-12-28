-- The Founder dashboard's finished work: what the owner decided about each piece, so it is never offered or sent twice.
CREATE TABLE public.founder_work_done (
  key text PRIMARY KEY CHECK (key ~ '^[a-z]+:[0-9a-z:-]{1,80}$'),
  kind text NOT NULL CHECK (kind IN ('invite','training','spa','private','quiet','draft')),
  decision text NOT NULL CHECK (decision IN ('sending','sent','unsure','given','no')),
  words text CHECK (length(words) <= 4000),
  decided_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX founder_work_done_recent_idx ON public.founder_work_done (decided_at DESC);

ALTER TABLE public.founder_work_done ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.founder_work_done FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.founder_work_done TO service_role;
GRANT SELECT, INSERT, DELETE ON public.founder_work_done TO authenticated;
CREATE POLICY founder_work_done_read ON public.founder_work_done FOR SELECT TO authenticated USING ((SELECT public.founder_side()) = 'owner');
-- The page may note a "no", a hand-off or an invitation the invitation service sent. A sent reply is written only by the founder-reply service.
CREATE POLICY founder_work_done_note ON public.founder_work_done FOR INSERT TO authenticated
  WITH CHECK ((SELECT public.founder_side()) = 'owner' AND words IS NULL AND (decision IN ('no','given') OR (decision = 'sent' AND kind = 'invite')));
-- Only a "no" or a hand-off can be taken back.
CREATE POLICY founder_work_done_undo ON public.founder_work_done FOR DELETE TO authenticated
  USING ((SELECT public.founder_side()) = 'owner' AND decision IN ('no','given'));

-- Off until the owner turns it on: one post written by Marketing each day the dashboard is opened. It uses AI credits.
ALTER TABLE public.founder_settings ADD COLUMN daily_writing boolean NOT NULL DEFAULT false;
