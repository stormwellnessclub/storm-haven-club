# PT Schedule: show who is waiting, and handle requests right on the schedule

## Why it's confusing today
- The waitlist panel shows "1. Client", "2. Client" instead of names. The names exist (Joelle Berry, Aya Beydoun, Dalia Beydoun), but the schedule looks up the wrong field on the person's record, so the name, phone and email come back blank.
- Every booked box looks the same grey "finished" style, so booked, requested and waiting all blend together.
- Pending requests only show as a faint outline; to approve one you have to leave and open the Requests page.

## What changes

1. Real names on the waitlist
   - Fix the lookup so each waiting person shows their name, phone, email and note, in line order with "Next in line".

2. Clear look for each state on the calendar
   - Booked: solid, normal-strength card (no washed-out "completed" look). Only sessions that actually happened look finished.
   - Requested (waiting for your OK): gold dashed card labelled "Request · Awaiting approval" with the client's name.
   - Waitlist: small gold badge "2 waiting" with names on hover/tap.

3. Approve requests from the schedule
   - Tapping a request opens the same side panel used for booked slots, showing:
     client name and contact, session type, requested date and time, their available timeframe/flexibility for each day, their note, and how they'll pay (package or amount owed).
   - Buttons: Approve, Offer another time, Decline. Approve uses the same approval step as the Requests page (same checks, same confirmation text to the client), so nothing is booked twice.
   - After approving, the card turns into a normal booked session right away.

4. "Waiting on you" strip at the top of the schedule
   - A short list of every pending request for the visible week (name, day/time, trainer). Tapping one jumps to it and opens the panel. The Requests page stays as-is.

## Technical details
- Fix `pt_schedule_waitlist_entries`: join `profiles p ON p.user_id = w.client_user_id` (currently `p.id`, which matches nothing).
- Extend `pt_schedule_pending_requests` (staff-only, unchanged security) to also return phone, email, notes, flexibility/day windows, and payment info, so the panel needs no second page. Clients still never see this.
- `PTSlotCard.tsx` / schedule cards: distinct styles per state (scheduled vs completed vs pending vs waitlist).
- Approve/alternate/decline reuse the existing request actions from the Requests page (shared hook), not a new path; existing booking confirmation messages continue as today. No test sends to clients.
- Update AGENTS.md note for PT schedule request handling.
