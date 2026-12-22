# Let staff book facial requests with Teresa, then test the confirmation messages

## What I found

- Your test request is saved: Sahar Durant, Detoxifying Purity Facial — 60, Wednesday December 23 at 1:00 PM, status New, no therapist assigned.
- None of the 15 facials has a therapist ticked in the spa setup. Teresa is ticked for massage, Aella Body Lab and recovery only. This is why the request shows "Not approved for this treatment."
- None of the 15 facials has working hours saved. The booking form looks for hours saved for that exact treatment, so it reports no available time, even though Teresa's massage hours on Wednesdays are 10 AM–8 PM and she has no appointments on December 23.
- Nothing is wrong with Teresa's schedule or with December 23 itself. The only closures saved are Thursday December 24 from 1 PM (Teresa) and Friday December 25 (whole spa).
- Jaime Brining's facial request for Saturday December 26 at 1:30 PM is stuck for the same reason.

## What I will do

1. Tick Teresa as approved for all 15 facials (60- and 90-minute versions).
2. Give each facial the same working hours Teresa already has for massage, day by day, with the room chosen by staff at booking, exactly as massage works today.
3. Confirm the website still shows facials as "request an appointment" for clients, so clients cannot book a facial directly. If I find any path where the new hours would let a client book a facial without staff, I will close it before finishing.
4. Check that your December 23, 1:00 PM request now shows Teresa as "Approved and available" and that the booking form offers times that day. I will not book it for you.
5. You then click "Book this request" and "Book Appointment" yourself with the confirmation box ticked. Tell me when it is done, and I will read the email and text records for that booking and report each one separately: sent, withheld (with the reason), or failed.

## What stays untouched

- No client is contacted and no card is charged by this change.
- Existing appointments, the Christmas closures, Teresa's massage, wrap and Aella Sculpt hours, and Arleacia's setup are not changed.
- Jaime Brining's request is not booked or changed; it simply becomes bookable by staff.
- No wording on the website changes.

## Please correct me if any of this is wrong

- Teresa performs all 15 facials, not only some of them.
- Facial hours should match her massage hours.
- Arleacia stays not approved for facials.

## Technical details

- Insert `spa_therapist_services` rows for Teresa (`85fae30e-…`) × every active `spa_services` row with `category = 'Facials'`.
- Insert `spa_service_availability` rows per facial copying Teresa's distinct active recurring massage windows (`specific_date IS NULL`, `room_id` NULL, `starts_on` NULL); no date-specific rows copied.
- Public flow: `spaMenu.ts` returns `request` for the Facials category regardless of windows; verify `spa-guest-checkout` / `reserve_spa_guest_checkout` and `SpaBookingModal` refuse or never reach a facial, and add a server-side refusal plus a test if they do not.
- Verify with `spa_assignment_candidates` for the Dec 23 13:00 request and the existing spa availability tests; closures from migrations 0282–0284 continue to apply to facials.
- After the owner books: read `email_audit_log` and `sms_messages` for that appointment; never report delivery from a "sent" record alone.
