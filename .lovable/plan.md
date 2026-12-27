# Move the two Saturday massages to Sunday

Move the existing bookings from Saturday, December 26 to today, Sunday, December 27, 2026, at **11:00 AM Michigan time**:

- **Unique Hill — Teresa Tyler:** 60-minute Storm Signature Massage.
- **Janeir Hartsfield — Arleacia Parker:** 60-minute Storm Signature Massage.

Keep both together in **Spa Room 4**, with their existing appointment records, signed intake forms, account links, notes, prices and payment details unchanged. Both signed intake forms are already linked to these appointments.

## Steps

1. Recheck that neither appointment has been completed or changed and that today's room and therapists remain clear. The current check found no appointments, closures or therapist blocks for today affecting this move.
2. Move the shared-room approval and both existing appointments to December 27 together in one transaction. Do not cancel or recreate either booking.
3. Verify both dates, 11:00 AM times, therapist assignments, room and unchanged signed intake-form links. Confirm both appear on today's staff schedule.

No code changes, deployment, publication, charges, refunds or messages are included. Leave Jaime's facial and every other booking untouched.

## Technical details

Update only `appointment_date` on the two `spa_appointments` records and their matching `spa_room_pairs` record. Update the pair first within the same atomic transaction so the shared-room guard validates against the new date; roll back everything if any conflict or guard fails. Preserve appointment IDs and `spa_intake_forms.appointment_id` references. Do not disable guards or alter recurring therapist hours.
