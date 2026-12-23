# Cancel the test facial and accept Jaime Brining's facial request

## What I found

- **Your test appointment:** Detoxifying Purity Facial — 60, Wednesday December 23 at 1:00 PM with Teresa Tyler, booked under Sahar Durant. It is confirmed, with no payment on it.
- **The other facial request:** Jaime Brining, Detoxifying Purity Facial — 60, requested for Saturday December 26 at 1:30 PM. It is still new and not booked.
  - Teresa Tyler is the only therapist approved for this facial, and she has nothing booked and no closure that day.
  - Jaime has no Storm account, no saved card, and no recorded agreement to receive texts.
- The other open facial requests (Zarri-anne Baugh, Lara Hazimeh, Fatima Melhem) are for dates that have already passed and are marked "contacted". I will not touch them.

## What I will do

1. **Cancel the test appointment.**
   Mark the December 23, 1:00 PM test facial as cancelled, with the reason "Test booking". No cancellation email or text is sent, and nothing is charged or refunded because nothing was paid. The record is kept, not deleted, and Teresa's 1:00 PM opens up again.

2. **Accept Jaime Brining's request.**
   Book the Detoxifying Purity Facial — 60 for Saturday December 26 at 1:30 PM with Teresa Tyler in Spa Room 5 (the room used for past facials), at the listed $165, payment in person. The booking goes through the same safety checks as the staff screen (conflicts, closures, working hours). The request is then marked Booked and linked to the appointment.

3. **Send Jaime the confirmation.**
   The standard confirmation email goes to her address with the appointment details and the link to create her account, sign the waiver and complete the facial intake. Nothing is charged.
   - **Text:** she has not agreed to receive texts, so the system will withhold the text. I will not override that.
   - **If I cannot send the email from here** (my access may not allow staff sends), I will stop after the booking and tell you plainly, so you can send it from the appointment yourself. I will not report it as sent unless the email record shows it.

4. **Report back** each part separately: test cancelled, Jaime booked, email result, text result.

## What stays the same

- No charges, refunds, or changes to any other appointment or request.
- No card link is emailed to Jaime in this step; the confirmation email already asks her to set up her account. Tell me if you also want a card link sent.
- No wording changes.

## Technical details

- Update `spa_appointments` `7d9e1b36-7fce-4dd8-8bcc-94b918036d6d`: `status='cancelled'`, `cancelled_at=now()`, `cancellation_reason='Test booking'`; no notification call. The linked request `7c705004-…` keeps its history.
- Run `check_spa_appointment_conflict` for 2026-12-26 13:30, 60 + 15 min, Teresa, Spa Room 5 before inserting.
- Insert a `spa_appointments` row for request `f9531795-d87b-40b6-89f1-232adf758fea`: guest booking (`user_id` null, `guest_name/email/phone` from the request), `created_via='admin_booking'`, `status='confirmed'`, service `f3961c16-…`, price 165; existing triggers (closure guard, guest-email account link, instant owner/therapist texts) run as normal.
- Update the request: `status='booked'`, `appointment_id`, `handled_at`.
- Send `spa_appointment_confirmation` through `send-email` with `setupUrlPath` for account creation; verify in `email_audit_log`. Text only through `send-sms` without consent bypass.
