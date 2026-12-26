# Tomorrow's two 11 AM massages: attach Unique's booking and ask only for her intake

## What I found

| Guest | Account | Waiver | Intake | Card (confirmed with Stripe) |
|---|---|---|---|---|
| Janeir Hartsfield (with Arleacia) | Yes | Signed | Done Dec 23 | Visa ending 6203 |
| Unique Hill (with Teresa) | Yes, under uniquehill27@yahoo.com | Signed | Not done | Mastercard ending 4345 |

- Janeir is complete. She gets no message.
- Unique's booking was saved with uniquehill127@yahoo.com (from the handwritten note). She signed up with uniquehill27@yahoo.com, phone (313) 633-6631, a few minutes after the set-up text. The booking only attaches to an account by matching email, so it stayed unattached. Staff screens therefore show her as missing account, waiver, intake and card, and tonight's 7 PM reminder asked her for all four.
- Her emails so far went to the "127" address, which may not be hers. Her texts were delivered.

## Steps

1. Attach Unique's Dec 26 booking to her account (the one with her name, her phone and the Mastercard 4345) and correct the booking email to uniquehill27@yahoo.com. Nothing else on the booking changes: same time, Teresa, Spa Room 4, price, notes. No charge.
2. Confirm on the staff side that the booking now shows account, waiver and card as done, with only the intake left.
3. Send Unique one text and one email through the existing spa set-up reminder (your approved wording, which names only what is still missing), from Sahar Durant's admin account as before. Both are tracked and logged on the booking.
4. Confirm the text is delivered and the email is recorded as sent, and tell you.
5. Send nothing to Janeir.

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
- Message sent by calling the existing `spa-setup-nudge` function for that appointment, which reads `spa_setup_status` and logs to `setup_nudges`. No code changes.

## Optional idea (not included)

- A "Link to account" button on staff spa bookings, so staff can attach a booking themselves when a guest signs up with a different email.
