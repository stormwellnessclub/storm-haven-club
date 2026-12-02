# Spa cancellations: late-cancel options, Jaya's booking, and client confirmations

## What staff will see (admin and front desk)

**24+ hours before the appointment** (no change):
- Refund to card minus card processing fees
- Keep as spa credit on file
- Reschedule instead

**Less than 24 hours before the appointment** (new):
- **Reschedule instead**: payment carries over to the new time
- **Keep as spa credit on file**: full amount paid becomes credit for later use
- **Refund to card (override)**: hidden behind an "Override late-cancel policy" switch. Staff must type a short reason before they can confirm. The refund is still minus card processing fees.
- **Charge the cancellation (policy)**: cancel and keep the payment, as it works today

Every override records who did it, when, and why. Admins can see this on the appointment.

## Jaya Gupta's booking
She called yesterday to cancel, so staff can settle her $120 booking from the cancelled appointment. All three options will be available there, with refund marked as an override and the reason "Client called Dec 1 to cancel." Nothing happens to her money until staff pick an option.

## Confirmation to the client
After staff choose, the client gets one email and one text (only if they've agreed to texts) saying what happened:
- Refund: "$X refunded to your card ending 1234. Allow 5–10 business days."
- Credit: "$X spa credit is on your account for your next visit."
- Reschedule: the new date and time.
Staff see a preview of the message and can turn it off for that one cancellation.

## Technical details
- `spa-cancel-settlement` edge function: add `override` flag and required `override_reason` on refund/credit when the appointment starts in under 24h; staff role check unchanged; reject refunds under 24h without an override.
- `spa_cancellation_settlements`: add nullable `is_late_cancel`, `override_reason`, `client_notified_at` columns (additive migration).
- `SpaCancelSettlementPanel.tsx`: show the panel for all paid cancellations; under 24h show reschedule, credit, policy charge, and an override switch that reveals refund plus a reason field.
- Notifications: transactional email through the existing `send-email` path to the client on record, and text through `send-sms` (consent checked, no bypass). Deduplicate per settlement with `client_notified_at`.
- Reuse the existing double-payout guard (already-refunded amounts subtracted).
- Add tests for the under-24h rule: refund blocked without an override, allowed with an override and reason.
