-- Same access as before; the signed-in check now runs once per request instead of once per row.
ALTER POLICY "Front desk can view all spa services" ON public.spa_services
  USING ((select public.has_any_role((select auth.uid()), ARRAY['front_desk']::app_role[])));
ALTER POLICY "Cafe staff can view cafe menu items" ON public.cafe_menu_items
  USING ((select public.has_any_role((select auth.uid()), ARRAY['cafe_staff']::app_role[])));
ALTER POLICY "Cafe staff can view cafe menu addons" ON public.cafe_menu_addons
  USING ((select public.has_any_role((select auth.uid()), ARRAY['cafe_staff']::app_role[])));
ALTER POLICY "Cafe staff can view cafe menu categories" ON public.cafe_menu_categories
  USING ((select public.has_any_role((select auth.uid()), ARRAY['cafe_staff']::app_role[])));
ALTER POLICY "Buyers view own vouchers" ON public.mothers_day_vouchers
  USING (buyer_user_id = (select auth.uid()) OR recipient_user_id = (select auth.uid()));