# Higher Self Society: January 7 sign-up and book vote

## What members will see
One clear box on the Higher Self Society page, near the top:

```text
+--------------------------------------------------+
|  Next gathering: Thursday, January 7, 7–9 PM     |
|  [ Join the January 7 gathering ]                |
|                                                  |
|  Vote for the book we'll read                    |
|  ( ) Breaking the Habit of Being Yourself        |
|  ( ) Atomic Habits                               |
|  ( ) The Mountain Is You                         |
|  ( ) + any new books you add                     |
|  Other suggestion (nonfiction): [__________]     |
|  [ Join & vote ]                                 |
+--------------------------------------------------+
```

- A "Join the January 7 gathering" button also goes at the top of the Events page and links straight to this box.
- Members sign up and pick one book in a single step. If they want, they can type another nonfiction book.
- Once they've voted, the box says "You're in for January 7. Your vote: ___".
- Same burgundy look as now.

## Ballot
- From the last list: Breaking the Habit of Being Yourself (Joe Dispenza), Atomic Habits (James Clear), The Mountain Is You (Brianna Wiest).
- New books: add any you send me before I build. You can also add more later.
- Voting closes at 11:59 PM Detroit time on Friday, December 18, unless you pick a different date.

## Admin
- The Round 2 (January) tab shows each book's vote count, who voted, sign-ups and typed suggestions.
- Once you choose the winner, it shows as "Currently reading" for January.

## Not changing
- December 3 history, RSVPs, check-ins and earlier votes all stay as they are.
- Sign-ups stay members-only. Nobody gets an email or text from this change.

## Technical details
- `src/lib/societyBooks.ts`: add a new vote slug for round 2 with its close date, have `isBookVoteOpen` check that date, list the ballot book keys on `NEXT_ROUND`, and add any new books to `SOCIETY_BOOKS`.
- `SocietyBookVote.tsx`: bring back the ballot inside the round-2 signup box, using the member-validated society RPC. Keep the nonfiction "Other" field.
- Migration: let `event_votes` accept the new slug until the close date, and re-enable only round-2 vote rows. Disabled round-1 rows stay as history.
- `SocietyBookVoteAdmin.tsx`: show round-2 counts on the round tab.
- Update tests in `societySignup.test.ts` for the open and closed vote window and the ballot keys. Update the AGENTS.md rule that said "HSS: society RSVPs only" to cover voting.
