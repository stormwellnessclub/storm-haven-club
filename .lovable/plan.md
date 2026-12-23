# Facial booking follow-up: intake text and card-link results

## What I found

**The card link did not try to charge for the facial.** The link only saves a card: no amount, no payment. When a card is saved, the card's bank is asked to verify it, and the bank refused the Visa ending 8310 with "this card or its account cannot be used" and advice not to retry that card. That refusal came from the bank, not from our booking. Nothing was charged, and the test facial has no payment recorded on it.

**The text had no intake link because of a rule in our code.** The follow-up text ("Before your facial… please complete your intake here") is only sent when the client still needs an account, a waiver or a card. The test was booked under Sahar Durant's member account, which already has a waiver and a saved card, so the text was skipped even though the facial intake was not filled in. The confirmation email did carry the intake link.

**Emailed card links are not being tracked.** Each time staff press "Email card link", the app tries to save a tracking record, but the record is refused by the database (the label it uses is not on the allowed list) and the error is hidden. So a declined card from that link never shows up for staff. Today's link left no record.

## What I will change

1. **Always text the intake link when an intake is still needed.**
   After a staff booking (and the "Resend link" button), the follow-up text goes out whenever any step is still open: account, waiver, intake or card. It still names only the steps that are actually missing, so a client with a waiver and card gets just "please complete your intake here: …". Clients with nothing left to do still get only the confirmation text. Text consent rules stay exactly as they are.

2. **Check whether the intake is already done before asking for it.**
   For facials, massage/body services and wraps, look for a completed intake on that appointment first, so nobody is asked twice (Aella Sculpt already works this way).

3. **Record every emailed card link and its result.**
   Allow the tracking record for staff-emailed card links, store the right reference so the bank's answer can be matched to it, and save "saved" or "declined" with the bank's reason.

4. **Show the result to staff where the link was sent.**
   On the client's detail screen and in the booking form's "No card on file" notice: "Card link sent · waiting", "Card saved", or "Card declined — reason", readable and not a pop-up that vanishes.

5. **Make the card page wording plain.**
   The email already says the card is only charged for services booked or approved. I will not add new client-facing wording without your approval; see the question below.

## What stays the same

- No charges, no changes to the test appointment, existing appointments, saved cards or prices.
- No messages sent to clients as tests.
- Facials on the website remain "request" only.
- The "Client notified" badge is not changed in this plan (the separate message-status idea is still open).

## Checks

- Tests for the text rule: intake only, card only, intake + card, guest, nothing needed (no text), intake already completed (no text).
- Test that a staff-emailed card link is recorded and that a decline or success updates it.
- Screen check of the staff views with isolated data, on desktop and phone.

## Technical details

- `src/hooks/useSpaBooking.ts` `sendSpaNotifications`: compute `mainTextPath` as the booking/intake link when `needsIntake` is true even if `cardTextPath` is null; derive `needsIntake` from existing intake rows (`spa_facial_intakes`, `spa_intake_forms`, `spa_body_wrap_intakes` via `intakeKindFor()`) for the appointment. Extend `spaFacialIntake.test.ts`.
- Migration: add `'admin_nonmember_link'` to the `card_setup_attempts.source` check constraint.
- `stripe-payment` `admin_send_nonmember_card_setup_link`: store `setupSession.setup_intent` (not the Checkout session id) in `stripe_setup_intent`, put `purpose`/`user_id` on `setup_intent_data.metadata`, and log insert errors instead of swallowing them.
- `stripe-webhook` `setup_intent.succeeded` / `setup_intent.setup_failed` already update `card_setup_attempts` by setup intent id; verify they match the new rows.
- Staff display reads `card_setup_attempts` by `metadata->>user_id` / customer id in `NonMemberDetail.tsx` and `AdminSpaBookingModal.tsx`.

## Optional ideas

- Resend the intake text to the test appointment's account once the fix is live, so you can see the new text on your phone.
- Add a line on the Stripe card page such as "No charge today — this only saves your card." (needs your approved wording).
