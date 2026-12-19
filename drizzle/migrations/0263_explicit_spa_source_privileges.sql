REVOKE ALL ON TABLE public.spa_booking_source_captures,public.spa_request_booking_sources FROM PUBLIC,anon,authenticated;
REVOKE ALL ON TABLE public.spa_booking_sources FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.spa_booking_sources TO authenticated;
GRANT ALL ON TABLE public.spa_booking_sources,public.spa_booking_source_captures,public.spa_request_booking_sources TO service_role;
REVOKE ALL ON FUNCTION public.spa_source_normalize(jsonb),public.spa_copy_booking_source(uuid,uuid),public.spa_booking_source_on_appointment(),public.spa_booking_source_on_request(),public.spa_booking_source_on_checkout() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.spa_source_normalize(jsonb),public.spa_copy_booking_source(uuid,uuid) TO service_role;
REVOKE ALL ON FUNCTION public.capture_spa_booking_source(uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.capture_spa_booking_source(uuid,jsonb) TO anon,authenticated,service_role;