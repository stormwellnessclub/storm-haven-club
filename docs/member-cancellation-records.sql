-- Why each cancelled member left, what they still owe under their contract, and any refund
-- (including Zelle and cash, which Stripe never sees).
-- Kept in its own staff-only table: members can read their own row in public.members,
-- and must not see how staff marked them. Recording only: nothing here charges, refunds,
-- emails or changes a membership.
CREATE TABLE IF NOT EXISTS public.member_cancellation_records (
  member_id uuid PRIMARY KEY REFERENCES public.members(id) ON DELETE CASCADE,
  outcome text NOT NULL CHECK (outcome IN ('broke_contract','per_agreement','released','never_started')),
  left_on date,
  contract_balance_cents integer NOT NULL DEFAULT 0 CHECK (contract_balance_cents >= 0),
  refund_cents integer NOT NULL DEFAULT 0 CHECK (refund_cents >= 0),
  refund_method text CHECK (refund_method IN ('stripe','zelle','cash','check','other')),
  refunded_on date,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid,
  -- Only a broken contract can carry a balance for the months left.
  CONSTRAINT member_cancellation_balance_needs_breach CHECK (contract_balance_cents = 0 OR outcome = 'broke_contract'),
  CONSTRAINT member_cancellation_refund_needs_method CHECK ((refund_cents = 0) = (refund_method IS NULL))
);
COMMENT ON TABLE public.member_cancellation_records IS 'Staff-only: how each cancelled membership ended, contract balance and refunds. Records only.';

-- The server, not the browser, records who made the last change and when.
CREATE OR REPLACE FUNCTION public.stamp_member_cancellation_record()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at := now();
  NEW.updated_by := auth.uid();
  IF TG_OP = 'UPDATE' THEN NEW.created_at := OLD.created_at; END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS stamp_member_cancellation_record ON public.member_cancellation_records;
CREATE TRIGGER stamp_member_cancellation_record BEFORE INSERT OR UPDATE ON public.member_cancellation_records
  FOR EACH ROW EXECUTE FUNCTION public.stamp_member_cancellation_record();

ALTER TABLE public.member_cancellation_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.member_cancellation_records FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.member_cancellation_records TO authenticated;
GRANT ALL ON public.member_cancellation_records TO service_role;
DROP POLICY IF EXISTS "Managers manage cancellation records" ON public.member_cancellation_records;
CREATE POLICY "Managers manage cancellation records" ON public.member_cancellation_records FOR ALL TO authenticated
  USING (public.has_any_role(auth.uid(), ARRAY['super_admin'::app_role,'admin'::app_role,'manager'::app_role]))
  WITH CHECK (public.has_any_role(auth.uid(), ARRAY['super_admin'::app_role,'admin'::app_role,'manager'::app_role]));
