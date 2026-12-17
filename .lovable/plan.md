# Final Blueprint invitation and separate deadlines

## Confirmed choices

- Send one final email and text for The 2027 Blueprint using the owner's previously approved invitation, unchanged apart from the approved closing sentence and real booking link.
- Email subject: **The 2027 Blueprint: reservations close tonight**.
- Added sentence: **Reservations close tonight at midnight.**
- Reservations close at the end of Thursday, December 17, 2026, Michigan time.
- Reserved guests can submit or update their personalization forms until **10 AM Friday, December 18, 2026, Michigan time**.
- Use the same three lists: members, non-member accounts and transferred contacts. Exclude reserved guests and respect each channel's consent, opt-outs and suppression rules.

## 1. Set and enforce the deadlines

The live Blueprint event currently has no reservation closing timestamp. Its guest form is currently set to close at 8 PM December 17. The checkout function checks event status and capacity but does not currently check a reservation deadline.

- Set the reservation deadline to midnight and the guest-form deadline to 10 AM the following morning.
- Enforce the reservation deadline both on the event page and when checkout is requested, so an already-open page cannot start a new reservation after midnight.
- Inspect all payment entry points and open payment attempts. Ensure the closing rule does not leave an open checkout able to bypass the deadline. Preserve completed payments and never cancel a payment already processing without first verifying its state.
- Keep guest forms available from private links and dashboards until their separate 10 AM deadline. Keep saved answers, uploads and reservations intact.
- Use the existing date fields where appropriate; add no unrelated settings or changes.

## 2. Prepare and send the final invitation

- Retrieve the actual previously approved invitation and booking link from Campaign Studio; do not reconstruct or invent additional wording.
- Prepare one final Campaign Studio campaign for both email and text. Reuse existing approved visual material where the previous invitation uses it; make no new artwork.
- Verify the final subject, closing sentence, Friday date, time and destination before sending.
- Recheck audience exclusions immediately before each channel sends. Deduplicate recipients and do not send another reserve invitation to people who have already reserved.
- Send after this plan is approved, using the existing campaign sender. Do not send production messages as tests.
- Report actual send outcomes, including failures and skipped recipients, without claiming delivery merely because a message was queued.

## 3. Tracking and follow-up

- Record email opens, email-link clicks and text-link taps from the first send through the existing tracking paths.
- Preserve unfinished-checkout recording and purchase attribution.
- Do not turn on unapproved reminder wording. Any existing follow-up must recheck payment and the closing deadline and must not invite reservations after midnight.
- This request authorizes the final invitation, not a separate guest-form message or an additional reminder campaign.

## Verification

- Add and run deadline tests for before, exactly at and after midnight, and for forms remaining editable until 10 AM.
- Check the event page and private guest-form experience in the running app without creating or charging a real reservation.
- Verify the saved timestamps and recipient exclusions before sending.
- Deploy any required changes before the invitation goes out so its booking link reflects the deadline. Verify the published page if publishing is required.
- Confirm the campaign's recorded send results and tracking links after sending.

## Technical details

- Event: `231e6465-7831-4541-acab-c802134ba56a`, slug `the-2027-blueprint`.
- Timezone: `America/Detroit`.
- Reservation cutoff: `2026-12-18T05:00:00Z`.
- Guest-form cutoff: `2026-12-18T15:00:00Z`.
- Inspect `events.signup_closes_at` for reuse as the reservation cutoff without changing Society eligibility or RSVP behavior.
- Guest-form deadline uses `events.intake_closes_at`, already read and enforced by `event-intake`.
- Reservation entry point includes `create-event-ticket-checkout`; check both embedded and hosted payment paths.
- Communications remain in Campaign Studio with `all_accounts_and_contacts` and `exclude-paid:the-2027-blueprint`, using the existing consent-checked senders.
