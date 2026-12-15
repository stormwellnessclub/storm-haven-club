# Announce the January book: The Power of Now

## What you'll get

1. The Higher Self Society page shows the chosen book.
2. An email and a text announcing it, saved for you to review before anything goes out.
3. A flyer to go with both.

The to-do list and reminders come right after this, as their own plan.

## 1. Update the Society page and event

- The January round shows **The Power of Now** by Eckhart Tolle, with its cover and short description, in place of "Book not yet selected".
- The date stays as it is: **Thursday, January 14, 7:00–9:00 PM, Storm Wellness Club**.
- The line under it changes from "Members vote for the book below" to "The book has been chosen."
- The January event description names the book, so calendars and the events list show it too.
- Your admin tab is renamed from "Round 2: January" to "Round 2: The Power of Now".
- The vote results stay saved as history. Existing sign-ups and replies are not touched.

## 2. Email and text (saved as drafts)

**Who gets it:** everyone on the Higher Self Society list, 25 people (14 from round one, 11 who joined for January). Texts only go to people who have agreed to texts.

**Email**

- Subject: Our January book: The Power of Now
- Heading: The votes are in.
- Body: "Thank you to everyone who voted. Our January read is The Power of Now by Eckhart Tolle, a guide to quieting the noise and living in the moment you're actually in. It's 236 pages, about eight pages a day between now and our gathering. We meet Thursday, January 14, from 7:00 to 9:00 PM at Storm Wellness Club. Let us know you're coming so we can set your place."
- Button: "Reply for January 14", which opens the Society page.
- Signed: The Storm Wellness Club Team

**Text**

"Higher Self Society: the votes are in. Our January book is The Power of Now by Eckhart Tolle. We gather Thursday, Jan 14, 7–9 PM at Storm. Tell us you're coming: [link]"

The text carries the flyer picture. I'll confirm the picture is attached before showing you the draft.

## 3. Flyer

- Light cream background with dark text, as you asked for Society flyers.
- The real book cover, the real gold Storm logo, typed wording. No computer-made imagery.
- Wording: "Higher Self Society · January" / "The Power of Now" / "Eckhart Tolle" / "Thursday, January 14 · 7–9 PM".
- Two sizes: square post and tall Story. I'll check both for cut-off or overlapping text and show them to you in the chat.

## 4. Sending

Nothing is sent or scheduled by this plan. Once you've seen the flyer and wording and say go, I'll send it signed in as your admin account, the same way as Monday's messages, and report how many emails and texts went out.

## Optional ideas

- A second message to the rest of your members inviting them to join the January round, if you want more people at the table. It would skip the 25 people already on the list so nobody gets two.
- A reminder to the same list about a week before January 14.

## Technical details

- `src/lib/societyBooks.ts`: add `bookKey: "power_of_now"` and the new label to the `round-2` entry in `SOCIETY_ROUNDS`. `bookFor()` already drives the cover, title and "The book has been chosen." line from that key.
- `events` row `c28b3116-…` (round-2): `round_state` from `selection_pending` to `book_selected`, description updated to name the book. Data change only, no schema change.
- Check every reader of `CURRENT_ROUND`, `NEXT_ROUND` and `round_state` so the page order and the closed ballot still render correctly.
- One `marketing_campaigns` draft, audience `hss_roster`, `event_tag` `higher-self-society-2027-01`, flyer uploaded as an asset and set as both the image block and `sms_image_url`. Sent through `campaign-studio` and `send-sms` with normal consent checks.
- Flyer rendered with the existing Python flyer script approach; book cover from the same source the page uses.

## Next, after this is approved

The to-do list for your admin dashboard, as its own plan. It will cover what you picked: unsent messages, upcoming event deadlines, your own notes, your social media calendar, payroll, stock-up reminders and class schedule creation, with reminders on the dashboard, by text and by email, and your assistant included.
