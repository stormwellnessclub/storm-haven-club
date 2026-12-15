# Holiday hours on the member dashboard and website footer

## What members and visitors will see
A small "Special hours" notice listing only the days still to come:

- Dec 24, 2026 — Christmas Eve, 9:00 AM–1:00 PM
- Dec 25, 2026 — Christmas, Closed
- Dec 31, 2026 — New Year's Eve, 8:00 AM–4:00 PM
- Jan 1, 2027 — New Year's Day, 9:00 AM–7:00 PM

Each day disappears the moment it's over (Michigan time). After Christmas Day only the two New Year's days show, and on January 2 the notice is gone everywhere.

## Where
1. Member dashboard: replaces the old Thanksgiving notice in the same spot.
2. Website footer, on every public page.

## Technical details
- One shared list of special-hours days (date, name, hours) in `src/lib/specialHours.ts` with `upcomingSpecialHours(now)` filtering by America/Detroit end of day; used by both `HolidayHoursBanner` and `Footer.tsx`.
- Footer filtering runs after the page loads (so the pre-built public pages don't freeze an old list).
- Small test: on Dec 26 only Dec 31 and Jan 1 show; on Jan 2 nothing shows.

## Also still open from Balgis's credit
- Her $100 is already on her account as Storm credit and the gift card is marked used. Class passes and class packages now take credit off at checkout automatically. I still need to finish a safe test checkout and save that work; Storm Shop, PT, events and spa don't take Storm credit yet.
