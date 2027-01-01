-- Club revenue is for the owner only. Every revenue and sales-tax report reads these
-- two tables (get_revenue_summary follows the same rules), so limiting them here
-- covers every screen. Background jobs use the service role and are unaffected.

DROP POLICY IF EXISTS "Finance staff read revenue ledger" ON public.revenue_ledger;
DROP POLICY IF EXISTS "Owner reads revenue ledger" ON public.revenue_ledger;
CREATE POLICY "Owner reads revenue ledger"
  ON public.revenue_ledger FOR SELECT TO authenticated
  USING ((SELECT public.has_any_role((SELECT auth.uid()), ARRAY['super_admin']::public.app_role[])));

DROP POLICY IF EXISTS "Finance staff read revenue sync state" ON public.revenue_ledger_sync_state;
DROP POLICY IF EXISTS "Owner reads revenue sync state" ON public.revenue_ledger_sync_state;
CREATE POLICY "Owner reads revenue sync state"
  ON public.revenue_ledger_sync_state FOR SELECT TO authenticated
  USING ((SELECT public.has_any_role((SELECT auth.uid()), ARRAY['super_admin']::public.app_role[])));
