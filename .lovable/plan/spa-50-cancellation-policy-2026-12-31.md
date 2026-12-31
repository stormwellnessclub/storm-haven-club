# Spa $50 cancellation policy

## What clients will get

Applies to every spa appointment except Red Light Therapy and the ice bed, which stay exactly as they are.

| When they act | What they can do |
|---|---|
| More than 24 hours before | Unchanged from today's update: refund minus processing fees, reschedule, or spa credit. No fee. |
| Under 24 hours, down to 8 hours before | Reschedule at no fee, **or** cancel: the $50 cancellation fee is kept and the rest is refunded minus processing fees. |
| Inside 8 hours, down to 2 hours before | Reschedule only. No cancel button. |
| 2 hours or less before, or no-show | Cannot cancel or reschedule online. The $50 is forfeited. |

The $50 replaces the old "full treatment price" rule everywhere it appears.

## Paying when they book

At checkout the client picks one of two options:

1. **Hold my appointment for $50** – $50 is charged now. It is taken off their bill when they come in, so they pay the rest at the spa.
2. **Pay in full now** – same as today, with a note that $50 of it is the cancellation fee.

This works the same for guests without an account, since the $50 is collected up front rather than relying on a saved card.

When a treatment is fully covered by a voucher, gift card or series, nothing is charged at booking (as now). The card they save is charged $50 only if they cancel inside 24 hours or don't show; the voucher or series session goes back to them.

## At the spa (staff side)

- The appointment shows "$50 hold paid" and the remaining balance.
- Checkout subtracts the $50 automatically, so staff only collect the difference. It can never be collected twice.
- A no-show or forfeited appointment keeps the $50 and is marked that way; nothing more is charged.
- Reschedule requests keep arriving in the existing **Spa change requests** list, with the original appointment, forms and payment kept.
- The cancel-with-fee choice (8–24 hours) also arrives as a request showing "$50 fee kept, refund $X". Staff press one button to send the refund. Nothing moves money on its own.
- Staff keep their existing override to waive the fee.

## Wording for your approval

Nothing below goes live until you approve it; change any word you like.

**Shown while booking and in the confirmation email:**

> Cancellation policy: Cancellations made less than 24 hours before your appointment carry a $50 cancellation fee. You may reschedule at no charge. Within 8 hours of your appointment, it may be rescheduled only. Within 2 hours of your appointment, or if you do not arrive, the $50 fee is forfeited.

**Next to the $50 option:**

> Hold your appointment with $50. This is applied to your treatment total when you visit.

**Next to pay in full:**

> Pay in full today. Your payment includes the $50 cancellation fee described below.

**Confirmation text message (added line):**

> Reschedule up to 2 hrs before. Cancelling keeps a $50 fee.

## Things I assumed – tell me if any is wrong

1. More than 24 hours ahead stays free (the three choices you approved earlier today).
2. A no-show costs $50, not the full price.
3. Aella Sculpt's $80 late fee becomes $50 like everything else. (A no-show on a prepaid Sculpt series currently uses up the session; I would change that to the $50 too.)
4. Appointments already booked and paid in full follow the new, gentler rules from the day this goes live.
5. A reschedule is still a request staff confirm, not something the client moves on their own.
6. The 2-hour cutoff from your earlier message still stands: inside 2 hours they can no longer reschedule and the $50 is forfeited.

## Testing

Practice bookings only, with every payment and message blocked: each time window, both payment options, a guest without an account, a voucher-covered booking, the checkout subtracting the $50 once, and a no-show. No real appointment, charge, refund, email or text during testing.

## Technical details

Confirmed in the code today:
- `spa_services.late_cancel_fee_cents` exists; only Aella Sculpt has a value (8000). Massage, wraps, facials and rituals have none and fall back to "full treatment charge applies" in `SpaChangeRequestDialog.tsx`.
- `spa-cancel-settlement/math.ts` uses a single 24-hour line (`hasFullNotice`) and refunds amount minus 2.9% + $0.30.
- `spa-policy-charge` charges late-cancel / no-show amounts to a saved card.
- `spa-guest-checkout` takes the full uncovered amount (or saves the card only when fully covered).
- The confirmation email says "Cancellations within 24 hours may incur a fee."
- `request_spa_appointment_change` only accepts requests with more than 24 hours' notice.

Changes:
- One shared rule file (browser + functions copy) returning the window: `free` (>24h), `fee` (8–24h), `reschedule_only` (2–8h), `locked` (≤2h), using Detroit time, with tests for each boundary. Recovery services named Red Light / ice bed are exempt.
- Migration (additive): set `late_cancel_fee_cents = 5000` on all non-exempt active services; add `deposit_cents`, `deposit_payment_intent_id`, `payment_choice` ('deposit' | 'full') on `spa_appointments`; extend `request_spa_appointment_change` with choice `cancel_with_fee` and the new windows (reschedule allowed down to 2h, refund/credit only >24h, cancel-with-fee only 8–24h, nothing ≤2h); extend the appointment write guard so clients cannot cancel directly inside 24h.
- `spa-guest-checkout` and the signed-in booking path in `SpaBookingModal.tsx`: accept `payment_choice`; deposit = one $50 PaymentIntent labelled "Spa Aella: <service> – $50 appointment hold" (Stripe label rule), card still saved.
- `SpaCompletionDialog` / spa checkout: subtract `deposit_cents` from the amount due; record it through the existing `covered_checkout` path so revenue is counted once in `revenue_ledger`.
- `spa-cancel-settlement`: new `fee_refund` action = refund (paid − $50) minus processing fee; for deposit-only bookings nothing is refunded and the settlement is recorded as fee kept. Keep the known limitation (an interrupted settlement cannot resume) unchanged.
- `spa-policy-charge`: late-cancel / no-show amount becomes the service fee ($50) and is skipped when a deposit already covers it.
- Wording: `SpaBookingModal`, `SpaGuestCheckout`, `SpaChangeRequestDialog`, `UpcomingBookingsPanel`, `send-email` spa confirmation, `spaSetupText` – all from one shared constant.
- `SpaChangeRequests.tsx` (admin, Front Desk, therapist availability): show the new choice and amounts.
- Roadmap: add this work to roadmap.md when building starts.
- Update memory: Aella spa policies and Aella Sculpt notes get the new rule added (nothing removed).
