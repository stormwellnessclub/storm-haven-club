# Spa early-cancellation requests

## What clients will see
For an appointment more than 24 hours away, replace the simple cancellation confirmation with three choices:
- Refund minus payment processing fees.
- Reschedule the appointment.
- Leave the payment as spa credit.

Record the client's choice and show it to staff, instead of only recording “Cancelled by member.” Use staff-reviewed requests: no automatic refund or credit issuance in this change.

## Staff handling
Show the client's name, appointment, recorded payment and requested outcome in the cancellation decision view. Keep requests pending until staff completes the appropriate action; a saved request must not be presented as a completed refund or issued credit.

Reschedule must preserve the existing appointment, intake, payment and card connections rather than cancel it before another time is secured.

## Boundaries
Keep the existing less-than-24-hour policy. Verify the precise 24-hour boundary in Detroit time. Do not offer a cash refund for a payment covered only by a voucher, gift card or package; preserve its coverage and show the applicable handling instead. Do not change existing bookings, issue real refunds or credits, or send messages while testing.

## Technical details and checks
Review every client spa cancellation entry point and use the same choice flow. Check existing settlement and rescheduling paths before connecting requests. Preserve historical records and settlement recovery safeguards; do not treat a processing claim as a completed settlement.

Add tests for the notice boundary, saved preferences, payment coverage, and pending versus completed handling. Check the client flow and staff display in the running app with writes and money movements intercepted. Publishing is separate from this change.
