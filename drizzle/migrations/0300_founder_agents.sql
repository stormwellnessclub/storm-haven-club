-- The Founder dashboard's agents: every job asked of one, and what came back. Each side sees only its own.
CREATE TABLE public.founder_agent_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  side text NOT NULL CHECK (side IN ('owner','assistant')),
  agent text NOT NULL CHECK (agent IN ('chief','events','marketing','brand','members','operations')),
  ask text NOT NULL CHECK (length(btrim(ask)) BETWEEN 1 AND 2000),
  status text NOT NULL DEFAULT 'working' CHECK (status IN ('working','ready','failed')),
  result jsonb,
  problem text,
  taken integer[] NOT NULL DEFAULT '{}',
  seen_at timestamptz,
  removed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
CREATE INDEX founder_agent_runs_recent_idx ON public.founder_agent_runs (side, created_at DESC);

ALTER TABLE public.founder_agent_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.founder_agent_runs FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.founder_agent_runs TO service_role;
GRANT SELECT ON public.founder_agent_runs TO authenticated;
GRANT UPDATE (taken, seen_at, removed_at) ON public.founder_agent_runs TO authenticated;
CREATE POLICY founder_agent_runs_read ON public.founder_agent_runs FOR SELECT TO authenticated USING (side = (SELECT public.founder_side()));
CREATE POLICY founder_agent_runs_mark ON public.founder_agent_runs FOR UPDATE TO authenticated
  USING (side = (SELECT public.founder_side())) WITH CHECK (side = (SELECT public.founder_side()));

-- The only way to start a job. It checks who is asking and keeps AI use to 40 jobs a day across both sides.
CREATE FUNCTION public.founder_agent_start(p_agent text, p_ask text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_side text := public.founder_side(); v_id uuid;
BEGIN
  IF v_side IS NULL THEN RAISE EXCEPTION 'Dashboard access required'; END IF;
  IF v_side <> 'owner' AND p_agent NOT IN ('chief','events','marketing') THEN RAISE EXCEPTION 'That agent works only for the owner'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('founder_agent_start'));
  IF (SELECT count(*) FROM public.founder_agent_runs
      WHERE status <> 'failed' AND created_at >= (date_trunc('day', now() AT TIME ZONE 'America/Detroit') AT TIME ZONE 'America/Detroit')) >= 40 THEN
    RAISE EXCEPTION 'Your team has done 40 jobs today, which is the daily limit. It starts again tomorrow.';
  END IF;
  INSERT INTO public.founder_agent_runs (side, agent, ask) VALUES (v_side, p_agent, btrim(p_ask)) RETURNING id INTO v_id;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.founder_agent_start(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.founder_agent_start(text, text) TO authenticated, service_role;
