-- Front Desk must be able to create and edit register items and add-ons,
-- including the required price. Existing table RLS still controls all writes.
CREATE OR REPLACE FUNCTION public.guard_cafe_price_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN
    RETURN NEW;
  END IF;
  IF public.has_any_role(auth.uid(), ARRAY['super_admin','admin','manager','front_desk']::app_role[]) THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'INSERT' OR NEW.price IS DISTINCT FROM OLD.price THEN
    RAISE EXCEPTION 'Only front desk, a manager or an admin can set register prices' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_cafe_price_changes() FROM PUBLIC, anon, authenticated;
