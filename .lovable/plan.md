# Add "The 2027 Blueprint" event

## What gets added
A new paid event in the existing Events system. It does not touch the class schedule, Higher Self Society or checkout.

- Name: The 2027 Blueprint. Tagline: Design your year.
- Date and time: Saturday, December 19, 2026, 5:30–7:30 PM (Detroit time)
- Spots: 24. The public page does not show how many are left or who registered.
- Price: $95 for members, $125 for non-members, using the event's existing separate member and non-member prices. Anyone can buy without applying for membership.
- Wording: your public description and short card wording, exactly as written. No promises about specific food, gifts, printing or materials.
- Type: Storm Wellness Club community or special event (not Higher Self Society)
- Picture: none for now. The page uses the usual Storm event fallback, with no AI or borrowed photos.
- Page address: /events/the-2027-blueprint

## Status
Saved as a **Draft**, so the public can't see it yet. Time, spots and pricing are now confirmed, so the only thing left is the final picture, unless you want it to go live without one. Once you say so, I'll switch it to published.

## What I'll check
- The draft shows the right date, time, prices and spots in the staff event screen.
- Checkout charges $95 to a signed-in member and $125 to a non-member. I'll check this without charging anyone.
- It does not show on the class schedule.
- No messages are sent to anyone.

## Technical details
- Insert one `events` row (status draft, slug `the-2027-blueprint`, start 2026-12-19 17:30 America/Detroit, end 19:30, capacity 24, member/non-member price columns 95/125, existing community/special category if one exists, otherwise flag it for the Events cleanup).
- Uses existing ticket/reservation/Stripe flow; no new tables or functions.
- Report back: event ID, slug, URL, status, pricing, eligibility, capacity, image status, remaining steps.
