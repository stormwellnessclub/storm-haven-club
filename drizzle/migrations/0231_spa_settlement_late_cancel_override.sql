ALTER TABLE public.spa_cancellation_settlements
  ADD COLUMN IF NOT EXISTS is_late_cancel boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS override_reason text,
  ADD COLUMN IF NOT EXISTS client_notified_at timestamptz;