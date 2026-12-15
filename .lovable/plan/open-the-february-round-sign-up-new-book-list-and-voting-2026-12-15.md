# Open the February round: sign-up, new book list and voting

## One thing I need from you
"Ask and It Is Given" is on your list twice (number 1 and number 4). I will build the list with the seven different books below. Tell me the eighth title if number 4 was meant to be another book, and I will add it.

## What members will see on the Society page

1. **January stays as the current round.** The Power of Now, Thursday, January 14, with its reply button, exactly as it is now.

2. **A new "Next Round" section for Thursday, February 11, 7:00–9:00 PM.**
   - Sign-up is open now and closes Saturday, January 9 at 11:59 PM Michigan time.
   - Voting happens in the same step as signing up and closes at the same moment.
   - Members already on the list stay on it. They do not sign up again; they only pick a book.

3. **The February book list.** Each book shows its cover, full title, author and number of pages, the same way the January list did.
   - Ask and It Is Given: Learning to Manifest Your Desires, Esther and Jerry Hicks
   - Super Attractor: Methods for Manifesting a Life beyond Your Wildest Dreams, Gabrielle Bernstein
   - The Power of Awareness, Neville Goddard, marked with a gold star and the words "Storm's pick"
   - You Are a Badass: How to Stop Doubting Your Greatness and Start Living an Awesome Life, Jen Sincero
   - The Magic, Rhonda Byrne (I am reading "Magic" as this book; tell me if you meant another)
   - The Seat of the Soul, Gary Zukav
   - Can't Hurt Me: Master Your Mind and Defy the Odds, David Goggins

   Page counts will match the edition whose cover is pictured. Two of these covers were not available from the cover source the page uses today, so I will find a real cover for each and check that every one appears before finishing.

4. **"Earlier book options" drop-down under the new list.** Closed by default so the page stays short. Opening it shows the books from earlier lists that have not been read yet, each with cover, title, author and pages, and members can vote for any of them just like the new ones:
   The Pivot Year, The Four Agreements, Dopamine Nation, The One Thing, The Alchemist, The 7 Habits of Highly Effective People, Atomic Habits, The Mountain Is You, Breaking the Habit of Being Yourself.
   The 48 Laws of Power and The Power of Now are left out because they have been read or chosen.

5. **Book recommendations.** The "Other recommendations" box stays, so members can suggest a nonfiction title and author while they vote.

6. **One vote per member**, changeable until January 9. After that the list shows "Voting is closed" and no more sign-ups or votes are accepted.

## What you will see in admin
- A new tab, "Round 3: February 11", on the Higher Self Society page with live vote counts, sign-ups, recommendations and replies.
- The Round 2 tab keeps its January vote results as history.
- The February 11 gathering appears on the events calendar.

## What does not change
- January sign-ups, replies, votes and today's 9 AM announcement.
- Member-only rule and guest approval rules.
- No message goes out about the February round in this step. Once it is live, I can prepare an email, text and flyer inviting members to vote, for your review.

## Technical details
- `src/lib/societyBooks.ts`: add the seven books (ISBN, pages, synopsis, optional local cover image), a `stormPick` flag, a `round-3` entry in `SOCIETY_ROUNDS` (meeting `2027-02-12T00:00:00Z`), ballot slug `hss-book-vote-2027-02`, close `2027-01-10T04:59:59Z`, new and returning key lists; make `CURRENT_ROUND`/`NEXT_ROUND` and the ballot generic per round instead of hard-coded round 2.
- `SocietyBookVote.tsx`: render new books, star badge, and a collapsible "Earlier book options" group; `HigherSelfSociety.tsx` and `EventsPortalSociety.tsx`: use the next round's slug, key and labels instead of `round-2` / "January 14".
- Database migration: insert the February 11 `events` row (`round_key = 'round-3'`, `rsvp_closes_at` unset, sign-up close Jan 9), update `can_self_join_society_next_round`, `hss_enforce_signup_close`, the society signup function and the `event_votes` trigger/policy to accept round 3 and the new slug until the Detroit close, keeping round 2 votes read-only.
- Tests: ballot open/closed at the January 9 boundary, and vote/sign-up refused after close; browser check of the page on a phone-sized screen (list, star, drop-down, covers).
- Update `src/components/society/AGENTS.md` for the generic next-round ballot.
