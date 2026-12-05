# Higher Self Society: January 7 sign-up and book vote

## What members will see
One clear box on the Higher Self Society page, near the top:

```text
+--------------------------------------------------+
|  Next gathering: Thursday, January 7, 7–9 PM     |
|  [ Join the January 7 gathering ]                |
|                                                  |
|  Vote for the book we'll read                    |
|  [cover] The Power of Now · Tolle · 236 pages    |
|          short description          ( ) vote     |
|  ... 6 more new books ...                        |
|  From our last list:                             |
|  [cover] Breaking the Habit ... ( ) vote         |
|  ... Atomic Habits, The Mountain Is You ...      |
|  Other suggestion (nonfiction): [__________]     |
|  [ Join & vote ]                                 |
+--------------------------------------------------+
```

- A "Join the January 7 gathering" button also goes at the top of the Events page and links straight to this box.
- Members sign up and pick one book in a single step. If they want, they can type another nonfiction book.
- Once they've voted, the box says "You're in for January 7. Your vote: ___".
- Same burgundy look as now.

## Ballot
Each book gets its cover picture, the author, a short description and its page count, the same layout as last time. New books come first and books from the previous list go below them.

New books:
1. The Power of Now by Eckhart Tolle (about 236 pages)
2. The One Thing by Gary Keller & Jay Papasan (about 240 pages)
3. The Alchemist by Paulo Coelho (about 208 pages)
4. The 7 Habits of Highly Effective People by Stephen R. Covey (about 381 pages)
5. The Four Agreements by Don Miguel Ruiz (about 163 pages)
6. Dopamine Nation by Anna Lembke (about 304 pages)
7. The Pivot Year by Brianna Wiest (about 400 pages)

From the previous list:
8. Breaking the Habit of Being Yourself by Joe Dispenza (about 352 pages)
9. Atomic Habits by James Clear (about 320 pages)
10. The Mountain Is You by Brianna Wiest (about 248 pages)

- Page counts are checked against the edition whose cover we show.
- Voting closes at 11:59 PM Detroit time on Friday, December 18, unless you pick a different date.

## Admin
- The Round 2 (January) tab shows each book's vote count, who voted, sign-ups and typed suggestions.
- Once you choose the winner, it shows as "Currently reading" for January.

## Not changing
- December 3 history, RSVPs, check-ins and earlier votes all stay as they are.
- Sign-ups stay members-only. Nobody gets an email or text from this change.

## Technical details
- `src/lib/societyBooks.ts`: add a new vote slug for round 2 with its close date, have `isBookVoteOpen` check that date, list the ballot book keys on `NEXT_ROUND`, and add the 7 new books to `SOCIETY_BOOKS` with key, title, author, ISBN, synopsis and a new `pages` field. Ballot order puts the new books first. Covers come from Open Library by ISBN, the same as before.
- `SocietyBookVote.tsx`: bring back the ballot inside the round-2 signup box, using the member-validated society RPC. Keep the nonfiction "Other" field.
- Migration: let `event_votes` accept the new slug until the close date, and re-enable only round-2 vote rows. Disabled round-1 rows stay as history.
- `SocietyBookVoteAdmin.tsx`: show round-2 counts on the round tab.
- Update tests in `societySignup.test.ts` for the open and closed vote window and the ballot keys. Update the AGENTS.md rule that said "HSS: society RSVPs only" to cover voting.
