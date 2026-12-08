# Move The 2027 Blueprint to Friday, December 18

## What changes
- Event date moves from Saturday Dec 19 to **Friday Dec 18, 2026**, same time **5:30–7:30 PM** (Detroit time), same 24 spots, same prices ($70 members / $95 non-members), same picture and booking link.
- The event description line "Saturday, December 19" becomes "Friday, December 18".
- The event page, calendar, reservation emails and Reception check-in all read the new date automatically.
- Project memory for this event is updated to Dec 18.

## People already affected
- 2 reservations already exist. Their places stay valid for the new date; nothing is cancelled or refunded.
- Members and non-members already got the announcement saying Dec 19. Nobody is messaged as part of this change.
- Next step after the move (only with your go-ahead): a short "date change" text and email — first to the 2 people who reserved, and optionally to everyone who got the announcement. I'll show you the wording first.

## Technical details
- Update `events` row `the-2027-blueprint`: `starts_at` 2026-12-18 22:30 UTC, `ends_at` 2026-12-19 00:30 UTC, replace the date line in `details`.
- Check the flyer image `/mnt/documents/2027_Blueprint_Flyer.png` and any code text mentioning Dec 19; regenerate the flyer with Dec 18 if it shows the date.
- Update mem://business/2027-blueprint-event and its index line.
- Verify the public event page shows Friday, December 18, 5:30 PM.
