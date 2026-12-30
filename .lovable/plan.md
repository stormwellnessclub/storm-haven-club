# Safe waitlist card promotion

## Confirmed issue
The current staff screen charges a saved card before asking Lovable Cloud to save the class booking. The live booking function can then refuse a full or cancelled class, a blocked account, or insufficient payment. The screen shows the failure but does not reverse the payment. Its existing refund action is for the customer's own spa booking payment and does not handle this staff class path.

The screen now uses the approved $35 non-member price, but the live promotion function still expects $30 for non-members. Staff can also select a $25 member rate without the booking function recognizing an active membership. All 19 existing waitlist tests pass; they test booking failures, not recovery of an external card payment.

## Proposed outcome
Staff promotion either creates one confirmed booking at the correct price or clearly reports that no booking was made and what happened to the payment. Repeat clicks and interrupted requests must never create a second charge or booking.

## Implementation order
1. Introduce a staff-only promotion attempt with a locked seat reservation and server-calculated price. Check capacity, cancellation, blocked accounts, membership eligibility and existing bookings before requesting any card payment. Preserve held passes and credits. Reserve seats through the same capacity checks used by other class booking paths so simultaneous bookings cannot take the same seat.
2. Coordinate payment and booking on the server, not in separate browser requests. Use one stable attempt identity for payment, booking and retries. Preserve fundraiser pricing, the $25 member rate, the approved $35 non-member rate and existing processing-fee calculations.
3. Finalize the booking only after verified payment success. If payment fails, release the reservation. If payment succeeded but booking cannot complete, first reconcile whether a booking was actually saved; refund only a verified unbooked payment. Record a retryable recovery state if refund confirmation is unavailable. Never label a pending refund as completed or ask staff to charge again.
4. Update the shared Admin, Front Desk and kiosk promotion screen to use this coordinated action. Show a confirmed booking only after it exists. Show charged, refunded or recovery-needed amounts explicitly on failure. Refresh the roster, waitlist and credit/pass balances. Send existing confirmations only for a newly confirmed booking, once.
5. Add focused tests for full/cancelled classes before payment, wrong member-rate selection, $35 non-member pricing, simultaneous seat claims, declines, payment success followed by booking failure, ambiguous responses, refund failure and retry, and repeated requests. Retain existing pass/credit tests.
6. Verify the staff flow with a real Front Desk account and an isolated practice class, using simulated payment outcomes rather than charging a real client's card. Verify both roster and waitlist after reload. Deploy the changed payment action only after checks pass; do not publish automatically.

## Technical details
Use additive migrations for reservation and recovery state, without rewriting migration 0318 or altering historical purchases. Caller verification remains in the handler, staff authorization remains authoritative, and the server derives the recipient and price from the waitlist entry. Every reservation must have a safe expiry and release mechanism; use a self-removing one-time timer rather than turning on polling schedules. Reconcile Stripe payment/refund outcomes before replaying an attempt.

## Boundaries
No real clients will be promoted, charged or refunded during verification. No existing charges will be changed automatically. No invitations, test emails or texts will be sent. Do not publish, change unrelated billing rules, remove cancelled roster names, or alter instructor pay.

## Acceptance criteria
- A refused promotion does not leave an undisclosed card charge.
- Full classes and ineligible rates are rejected before payment.
- One successful attempt produces one payment, one booking and one claimed waitlist entry.
- Refund or recovery state stays visible and is safe to retry without charging again.
- Admin, Front Desk and kiosk all use the same verified outcome.
