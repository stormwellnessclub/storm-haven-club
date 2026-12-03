# Make the Higher Self Society Dec 3 counts add up everywhere

## What the real records say (checked just now)

Round 1 roster has 15 people. Dec 3 has 14 people going in total.

```text
GOING (14)
  Round 1 members who RSVP'd yes ............ 7  Alise James, Amineh Ahmad, Aya Beydoun, Diala Kawar,
                                                 Nadine Dabaja, Sarah Kawar, Yassmena Dabaja
  Round 1 members who reserved on event page  2  Aya Charafeddine, Ayah Abouarabi
  Round 2 members who RSVP'd yes for Dec 3 .. 4  Noor Jassem, Rayanne Haidar, Sahar Durant, Savannah Alawieh
  Not in any round, reserved on event page .. 1  Keziah Smith
MAYBE (1) .................................... Zahraa Jaber (Round 1)
HAVEN'T ANSWERED (5, all Round 1)
  Got the last-call email/text ............... 4  Batoul Joseph, Elizabeth McVicar, Lilian Chahrour, Maryam Hachem
  Closed the RSVP box without answering ...... 1  Susu Berry

Round 1 check: 7 + 2 + 1 maybe + 5 not answered = 15
```

## Why the lists look different

- The event card counts only the 3 event-page reservations ("Sold 3") and shows the 11 RSVPs on a separate line, so it never shows 14.
- The Round 1 list also includes the 4 Round 2 members and Keziah, so it has 20 names instead of 15, and nothing explains the difference.
- Susu Berry shows as "Haven't answered" on the list, but the last-call message treated her as answered, so she was left out (4 sent instead of 5).

## Changes

1. Event card for Dec 3: show **Going 14** (11 RSVPs + 3 event-page reservations) and Maybe 1, using the same shared list as the Higher Self Society page. Ticket sales and revenue stay as they are.
2. Round 1 list: add a summary line that adds up, for example "Round 1 roster 15: 9 going · 1 maybe · 5 haven't answered. Also going: 4 from Round 2 + 1 guest = 14 total going." Add a filter to show Round 1 roster only or everyone going.
3. Count "closed without answering" as "Haven't answered" everywhere, including the last-call audience, so Susu would be included next time. Nothing gets sent to her unless you ask.

## Technical details

- `src/pages/admin/EventsHub.tsx`: for society events, take the going/maybe counts from `useSocietyRoundAttendance` / `buildRoundAttendance` instead of showing `sold` alone.
- `src/components/events/SocietyRsvpList.tsx`: add the roster and others breakdown plus a roster-only filter; the rows themselves don't change.
- `supabase/functions/campaign-studio/index.ts` `hss_no_rsvp`: treat `response = 'dismissed'` as not replied.
- Add a test in `src/lib` that checks the breakdown adds up (roster = going + maybe + can't + not answered).
- No RSVPs, reservations or messages change.
