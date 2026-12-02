# Spa cancellation choices for staff (refund, keep credit, or reschedule)

## What happens today
When a massage is cancelled with more than 24 hours' notice, the appointment is only marked cancelled. Nothing happens to the money: a card payment is not refunded, and a gift card, voucher, package session or membership credit is not given back automatically. Staff have to sort it out by hand. 8 cancelled appointments so far had money paid on them.

(Cancellations inside 24 hours keep the existing rule: full charge, no change.)

## What we'll build (admin and front desk only)
When staff cancel a spa appointment with more than 24 hours' notice, a panel opens inside the appointment view (no pop-up) showing how it was paid and three choices:

1. **Refund to card, minus processing fees**
   - Refunds the card amount less the processing fee the client paid (2.9% + $0.30).
   - Shows the exact refund before staff confirm, e.g. "Paid $170.91 · Refund $165.62".
   - Only offered for the part paid by card; gift card / voucher / package parts can't go back to a card.
2. **Keep as credit on file**
   - The full amount paid (or the package session / gift card / voucher / membership credit used) goes back on the client's account for a future spa booking.
   - Shows on their profile and is used automatically at their next spa checkout.
3. **Reschedule**
   - Opens the same appointment's calendar to pick a new date/time with the same therapist type and treatment. Payment, intake and waiver carry over; nothing is charged or refunded.

Rules:
- Each cancellation can be settled only once (no double refunds or double credits).
- Staff pick the choice; the client gets the normal cancellation email + text, mentioning which option applies.
- Online client self-cancellations stay as they are, but will land in a "Needs a decision" list for staff so nothing is forgotten.
- Recorded in the appointment's history: who chose what, when, amount.

## Technical details
- New `spa_cancellation_settlements` table (appointment_id unique, choice, refund_cents, fee_kept_cents, credit_cents, stripe_refund_id, staff user, created_at) with grants + staff-only RLS.
- New edge function `spa-cancel-settlement`: verifies staff role, re-reads appointment, computes refund = card amount − processingFeeCents (shared `policy.ts`), issues Stripe refund on `payment_intent_id` with idempotency key; credit path restores package session / voucher / gift card balance and writes a spa credit (reuse existing credit ledger where it fits); all in one locked transaction via an RPC.
- Revenue: refunds flow into `revenue_ledger` via the existing Stripe sync as negative lines; no direct table sums.
- UI: settlement panel in the admin + front-desk spa appointment detail; "Needs a decision" filter for paid cancellations without a settlement.
- Tests for the refund math and the "only once" rule.

## Open question
- Should the refund option also be offered to clients who cancel online themselves, or stay staff-only?
