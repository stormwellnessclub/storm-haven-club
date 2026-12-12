CREATE TABLE public.spa_facial_intakes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id uuid NOT NULL UNIQUE REFERENCES public.spa_appointments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  full_name text,
  phone text,
  date_of_birth date,
  skin_type text,
  skin_concerns text[] NOT NULL DEFAULT '{}',
  current_products text,
  uses_retinoids boolean,
  retinoids_last_used text,
  accutane_past_year boolean,
  allergies text,
  pregnant_or_breastfeeding boolean,
  recent_treatments text,
  active_skin_issues boolean,
  active_skin_details text,
  medical_notes text,
  goals text,
  consent_agreed boolean NOT NULL DEFAULT false,
  signature_name text,
  signature_image text,
  signed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX spa_facial_intakes_user_idx ON public.spa_facial_intakes (user_id);
ALTER TABLE public.spa_facial_intakes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "View facial intake" ON public.spa_facial_intakes FOR SELECT TO authenticated
USING (user_id = (select auth.uid())
  OR (select public.has_role((select auth.uid()), 'admin'::app_role))
  OR (select public.has_role((select auth.uid()), 'super_admin'::app_role))
  OR (select public.has_role((select auth.uid()), 'manager'::app_role))
  OR (select public.has_role((select auth.uid()), 'front_desk'::app_role))
  OR (select public.has_role((select auth.uid()), 'spa_staff'::app_role)));

CREATE POLICY "Owners insert facial intake" ON public.spa_facial_intakes FOR INSERT TO authenticated
WITH CHECK (user_id = (select auth.uid())
  AND appointment_id IN (select id from public.spa_appointments where user_id = (select auth.uid())));

CREATE POLICY "Owners update facial intake" ON public.spa_facial_intakes FOR UPDATE TO authenticated
USING (user_id = (select auth.uid()))
WITH CHECK (user_id = (select auth.uid())
  AND appointment_id IN (select id from public.spa_appointments where user_id = (select auth.uid())));

CREATE TRIGGER spa_facial_intakes_updated_at BEFORE UPDATE ON public.spa_facial_intakes
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();