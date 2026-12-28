-- Eleven marketing specialists join the Founder dashboard's agents. The Marketing agent already there becomes their director.
ALTER TABLE public.founder_agent_runs DROP CONSTRAINT founder_agent_runs_agent_check;
ALTER TABLE public.founder_agent_runs ADD CONSTRAINT founder_agent_runs_agent_check
  CHECK (agent IN ('chief','events','marketing','brand','members','operations','planner','audience','voice','reels','campaigns','growth','design','community','search','ads','partners'));

CREATE OR REPLACE FUNCTION public.founder_agent_start(p_agent text, p_ask text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_side text := public.founder_side(); v_id uuid;
BEGIN
  IF v_side IS NULL THEN RAISE EXCEPTION 'Dashboard access required'; END IF;
  IF v_side <> 'owner' AND p_agent NOT IN ('chief','events','marketing','planner','audience','voice','reels','campaigns','growth','design','community','search','ads','partners') THEN RAISE EXCEPTION 'That agent works only for the owner'; END IF;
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
