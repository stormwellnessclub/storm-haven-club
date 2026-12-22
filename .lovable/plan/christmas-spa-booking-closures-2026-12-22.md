# Christmas spa booking closures

## Requested outcome
- Thursday, December 24, 2026: Teresa’s schedule is closed from 1 PM for the rest of the day, with exactly one exception: keep her existing confirmed 1:30–2:30 PM massage and its 15-minute cleanup.
- Friday, December 25, 2026: close the entire spa schedule for the full day, including all therapists and recovery appointments without a therapist.
- Use America/Detroit time. Leave every other date and recurring schedule unchanged.

## Verified current state
- Thursday’s 1:30 PM appointment is still confirmed.
- Friday has no non-cancelled spa appointments.
- Neither date has saved therapist blocks.
- Existing therapist blocks reject overlap with an existing appointment and do not cover appointments with no assigned therapist. Therapist blocks alone cannot represent both requested closures safely.

## Changes
1. Add date-specific closure support for the whole spa or one therapist, with a narrowly scoped existing-appointment exception.
2. Save Teresa’s December 24 closure from 1 PM through the end of the day, exempting only the verified existing appointment. Do not cancel, move, charge or notify that client.
3. Save an all-spa closure for December 25, covering the whole day regardless of service, room or therapist.
4. Make customer calendars, guest checkout, portal bookings and staff booking checks respect the closures. Reject bookings that would extend into closed time. Keep the exception visible and usable for attendance and checkout; it must not permit additional appointments or moving the booking elsewhere within closed time.
5. Show the closures in the staff schedule without changing recurring hours or removing services.

## Verification
- Recheck live appointments immediately before saving; flag any new conflicts rather than cancelling them.
- Test that Teresa cannot receive another booking at or after 1 PM Thursday, or a treatment extending past 1 PM.
- Test that the retained appointment remains confirmed and can still be handled normally.
- Test Friday refusal for therapist-backed and therapist-free treatments, including direct booking attempts.
- Test that Thursday before the cutoff and dates outside these closures retain their normal availability.
- Check the booking calendars and staff schedule, and verify the saved live closures. Do not create production appointments, payments or test messages.

## Technical details
- Use additive date-specific closure records with optional therapist scope and an explicit existing-appointment exception; do not relax the current therapist-block overlap guards globally.
- Apply authoritative appointment-write enforcement and shared availability/conflict checks, including guest reservation paths.
- Limit closure management to authorized staff under existing role checks. Public availability exposes only blocked times, never client identity.
- Add focused regression tests for the cutoff, existing-booking exception and whole-spa closure.
