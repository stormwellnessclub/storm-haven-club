CREATE OR REPLACE FUNCTION public.append_spa_setup_nudge(_appointment_id uuid, _entry jsonb)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
 UPDATE public.spa_appointments SET setup_nudges = setup_nudges || jsonb_build_array(_entry) WHERE id = _appointment_id;
$$;
REVOKE EXECUTE ON FUNCTION public.append_spa_setup_nudge(uuid,jsonb) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.append_spa_setup_nudge(uuid,jsonb) TO service_role;