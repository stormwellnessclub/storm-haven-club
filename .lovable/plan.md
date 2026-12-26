# Tomorrow's two 11 AM massages: show both saved cards on the booking, and ask Unique only for her intake

## What I found

| Guest | Account | Waiver | Intake | Card (confirmed with Stripe) |
|---|---|---|---|---|
| Janeir Hartsfield (with Arleacia) | Yes | Signed | Done Dec 23 | Visa ending 6203 |
| Unique Hill (with Teresa) | Yes, under uniquehill27@yahoo.com | Signed | Not done | Mastercard ending 4345 |

- Janeir is complete. She gets no message.
- Unique's booking was saved with uniquehill127@yahoo.com (from the handwritten note). She signed up with uniquehill27@yahoo.com, phone (313) 633-6631, a few minutes after the set-up text. The booking only attaches to an account by matching email, so it stayed unattached. Staff screens therefore show her as missing account, waiver, intake and card, and tonight's 7 PM reminder asked her for all four.
- Her emails so far went to the "127" address, which may not be hers. Her texts were delivered.

## Why the cards don't show to staff

- Both cards are saved on the guests' customer records. The spa appointments screen only shows a saved card inside the checkout window, and only when the booking is attached to the person's account.
- Janeir's booking is attached, so her Visa 6203 is there at checkout, but nothing on the appointment itself says so.
- Unique's booking is not attached to her account (different email), so the appointment shows no card at all.

## Steps

1. Attach Unique's Dec 26 booking to her account (the one with her name, her phone and the Mastercard 4345) and correct the booking email to uniquehill27@yahoo.com. Nothing else on the booking changes: same time, Teresa, Spa Room 4, price, notes. No charge.
2. Confirm on the staff side that the booking now shows account, waiver and card as done, with only the intake left.
3. Send Unique one text and one email through the existing spa set-up reminder (your approved wording, which names only what is still missing), from Sahar Durant's admin account as before. Both are tracked and logged on the booking.
4. Confirm the text is delivered and the email is recorded as sent, and tell you.
5. Send nothing to Janeir.
6. Show set-up status directly on every spa appointment for staff (admin and Front Desk): saved card as "Visa •••• 6203" or "No card on file", plus waiver and intake done or missing, so nobody has to open checkout to find out.
7. When a booking is not attached to an account but an account exists with the same phone number and name, show staff "Possible account: [name, email, card]" with a **Link to this account** button. Staff choose; nothing links on its own. Each link is recorded with who did it.
8. Check both on desktop and phone with these two bookings: Janeir shows Visa 6203, Unique shows Mastercard 4345 after step 1.

## Exact messages to Unique

Text to (313) 633-6631:

> Storm Wellness Club: Your Storm Signature Massage is today, Sat Dec 26 at 11:00 AM. Please complete your intake here so we can hold your appointment: https://stormwellnessclub.com/portal/bookings?intake=… . Without it we are unable to hold the time. Reply STOP to opt out.

(It will say "tomorrow" if it goes out before midnight Michigan time.)

Email to uniquehill27@yahoo.com:

> Subject: Please complete your intake to hold your appointment
> Hi Unique, your Storm Signature Massage with Teresa Tyler is Saturday, December 26 at 11:00 AM. Please complete your intake so we can hold your appointment. [Complete my intake]

The email uses the existing approved set-up reminder layout; only the missing step changes.

## What I will not do

- No card request to either guest, since both cards are on file.
- No charge, no cancellation, no change to Janeir's booking.
- The $60 guest-pass note stays staff-only.

## Technical details

- One data change on `spa_appointments` row `b4ec17b5-…`: `user_id` set to Unique's account id and `guest_email` corrected. This is an owner-approved link, not an automatic email match.
- Message sent by calling the existing `spa-setup-nudge` function for that appointment, which reads `spa_setup_status` and logs to `setup_nudges`.
- Status line: a small shared component fed by `useAdminSpaAppointments` (already loads `customer.card_brand/card_last4`) plus the existing staff set-up data (`staff_spa_holds_at_risk` / `useSpaServiceRequests` pattern) for waiver and intake; used in `SpaAvailabilityTab` and `SpaAppointmentEditModal`, and so in the Front Desk view that reuses them.
- Linking: new staff-only checked function `staff_link_spa_appointment_account(appointment_id, user_id)` that requires the appointment to be unattached and the account's phone (digits) to equal the booking's guest phone, then sets `user_id` and logs to `admin_action_log`; a staff-only lookup function returns candidates. Small test for the match rule (same phone required; email alone or name alone never offers a link).
- Spa-staff role cannot read non-member card details today; the status line will show them only "Card on file / No card on file" through the checked function, not card numbers.
