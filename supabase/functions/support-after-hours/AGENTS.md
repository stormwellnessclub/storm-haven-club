# Support after-hours acknowledgements

- Support after-hours acknowledgements use the shared Detroit/holiday rules in `supabase/functions/_shared/supportHours.ts`, a message-event handler and service-only per-conversation/closed-period claims; retries wake only on failed sends, and only an explicit staff resolution request may resolve after email acceptance with no newer member message. Why: one automatic reply, no idle polling, and support status never changes membership billing.
