# Events page audit and cleanup

## What I found (checked on desktop and phone today)

1. **Same thing shown twice in a row.** The "Next at the club" box and the burgundy banner right under it are both the Higher Self Society. Visitors scroll past two big blocks that say the same thing.
2. **Blank picture area.** The "Next at the club" box has a large empty cream space where the photo should be on desktop; on phone the photo is missing entirely, so the box looks unfinished.
3. **Old voting wording.** That box still says "Book to be chosen by members" and "The book is chosen through the member vote." Voting was removed — this is wrong now.
4. **The calendar looks empty.** The one upcoming event is pulled out into the top box, so "Explore the Calendar" shows only a filler card ("New gatherings are added…"). It feels like nothing is happening.
5. **Repeated sentences.** "New gatherings are announced through the season…" and similar lines repeat; the Member Rituals section at the bottom re-explains what the banner and filler already said.
6. **Hard to move through.** No quick way to jump to the calendar; the filter buttons sit halfway down. On phone, the "Member Rituals" filter is cut off to the side, and Grid/Month sit on a separate line.
7. **Big uneven gaps.** Large empty spaces between sections (especially the dark band before Member Rituals on phone), so the page feels scattered.

## What I'll change (look only — no events, prices or sign-ups change)

- **Top:** keep the photo and headline, shorten the gap, and add two simple buttons: "See the calendar" (smooth-scrolls down) and "Member Rituals".
- **One "Next at the club" box** with a real photo (falls back to the Society book photo when an event has none), correct wording with no voting language, date/time and View Event. Remove the duplicate burgundy banner; the Society link moves into that box.
- **Calendar right after it,** always listing every upcoming event including the next one, so it is never empty. Filters fit on phone (no hidden button) and stay in one tidy row with Grid/Month.
- **Filler card only when there are truly no other events,** with one short line instead of repeated text.
- **Member Rituals section** kept, tightened so it doesn't repeat the earlier copy; even spacing between all sections.
- Smooth scrolling and consistent spacing on phone and desktop; check both after.

## Technical details

- File: `src/pages/EventsIndex.tsx` (presentation only). Stop excluding `featured` from `gridEvents`; remove the standalone society `<Link>` section; image fallback to `societyImg` when `image_url` missing/broken (onError); strip vote copy in the featured subtitle/description when it matches legacy vote text, and update the stored HSS Jan 7 event subtitle/description text if it contains "vote" (data text fix only).
- Hero anchor buttons → `#event-listing` with `scroll-behavior: smooth`; filter row `flex-wrap` on mobile.
- Verify with Playwright screenshots at 1280 and 390 widths.
