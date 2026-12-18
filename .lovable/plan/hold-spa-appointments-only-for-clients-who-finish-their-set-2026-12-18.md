# Hold spa appointments only for clients who finish their set-up, and catch it automatically

## What I found tonight

Only one facial is on the books right now, so this is one person, not several:

- **Zarri-anne Baugh** — Customized Facial (60 min), **tomorrow, Friday Dec 18, 4:30 PM** with Teresa Tyler. Booked by you on Dec 15 from her Dec 12 request.
- She was texted and emailed the set-up link on Dec 15 (the text shows delivered).
- On Dec 16 at 6:01 PM she **did create her account and saved a card (ending 3120)**.
- Her booking never attached to that new account, so when she signed in she saw no appointment and no intake form. Seven minutes later she sent the second request (Dec 18, 4:00 PM). That second request is a duplicate of the booking she already has.
- Her **facial intake is still not filled out**. I have not yet confirmed whether her waiver is signed; that is the first thing I check.
- Yesterday's 24-hour reminder was marked as sent but nothing actually went to her, because the reminder only looks up clients who have an account attached to the booking.

The other facial requests (Lara Hazimeh, Fatima Melhem, Angie Harris, Fatine Anani) are marked contacted with no appointment booked, so nothing is being held for them. I am leaving those alone.

So the miss was on the site's side, not hers: the booking did not follow her into her account, and the reminder skipped her.

## Step 1 — Tonight, for Zarri-anne

1. Attach tomorrow's booking to her account so the appointment and the facial intake show on her dashboard. Nothing is deleted.
2. Mark her second request as already booked (kept on record, linked to the same appointment) so it stops showing as a new request.
3. Check her waiver.
4. Send her one text and one email. Because her card is already saved, the message asks only for what is still missing (your saved rule: name only the steps still needed).

Proposed wording — approving this plan approves this wording; tell me any change and I will use yours instead:

**Text**
> Storm Wellness Club: Your Customized Facial is tomorrow, Fri Dec 18 at 4:30 PM. Please complete your intake here so we can hold your appointment: [her link]. Without it we are unable to hold the time. Reply STOP to opt out.

**Email** — subject: *Please complete your intake to hold your facial*
> Hi Zarri-anne,
> Your Customized Facial is tomorrow, Friday, December 18 at 4:30 PM with Teresa Tyler.
> Please complete your facial intake so we can hold your appointment. Without it we are unable to hold the time.
> [Complete my intake]

If her waiver turns out to be unsigned, "sign the waiver and" is added before "complete your intake". If a client has no card, the same message says "add a card on file" as well.

The text goes through the normal permission check. If it is held back, I tell you and the email still goes.

Nothing cancels on its own. If she has not finished by the time you choose, she shows as "at risk" and you or the front desk release the time.

## Step 2 — Fix the two gaps that caused this

- **Bookings follow the client into their account.** When someone signs in, any booking made under their confirmed email attaches to their account right then, instead of depending on the exact moment the account is created.
- **Reminders reach clients without an account.** The 24-hour and 2-hour reminders use the contact details saved on the booking when there is no account, and are only marked sent when something really went out.
- **Facials are included in the "still needed" check.** Today the reminder checks intake for massage and body treatments only.
- **Repeat requests are flagged.** When a request comes from someone who already has an upcoming booking, the request list shows "Already booked — Fri Dec 18, 4:30 PM" so staff do not book twice or chase a duplicate.

## Step 3 — Staying on top of it without you asking

- **"Holds at risk" list** on the admin dashboard and the front desk Spa screen: every upcoming spa appointment still missing a card, intake or waiver, what is missing, when the client was last messaged, and a Resend button.
- **Automatic follow-up for every booked treatment** (all spa services, not only facials), stopping the moment the client finishes:
  - at booking (already happens)
  - 48 hours before
  - 24 hours before (added to the existing reminder, no extra background job)
- **Alert to you** by text and email when an appointment is within 24 hours and still incomplete, so you decide whether to release it.
- Every one of these messages is logged against the appointment so you can see what went out and when.

The 48-hour and 24-hour messages use the same wording as above with the date filled in. They stay off until you approve the wording.

## Technical details

- Appointment `4cfb88fa-…` has `user_id` null and `guest_email` z.baugh18@yahoo.com; profile `328d5c8e-…` was created 23:01:20.030 and `auth.users.email_confirmed_at` set 23:01:20.044, so `link_spa_guest_appointments()` ran before the email counted as confirmed. Fix: add a signed-in `claim_my_spa_guest_appointments()` function (verified email, `auth.uid()`), called when the portal/member bookings load; keep the existing trigger.
- Data changes for step 1: set `spa_appointments.user_id`; set request `48eeaa09-…` to `booked` with the same `appointment_id`.
- `send-spa-reminders`: fall back to `guest_email`/`guest_phone`; compute missing steps with `intakeKindFor()` (facial → `spa_facial_intakes`); reuse `spaSetupText` (moved to a shared helper for the function and the client); set `reminder_*_sent_at` only after a send is accepted.
- New column on `spa_appointments` for a setup-nudge log (timestamps + channel); 48-hour nudge runs inside the existing reminder schedule, de-duplicated per appointment with `send-sms` idempotency keys.
- "Holds at risk" reads one staff-only database function shared by admin and front desk.
- Tests: missing-step wording (card saved vs not, facial intake, waiver), guest-contact fallback, duplicate-request flag.

## Not included

- No automatic cancellation of appointments.
- No change to the other four facial requests.
