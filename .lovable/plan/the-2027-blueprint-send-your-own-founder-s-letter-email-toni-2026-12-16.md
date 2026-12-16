# The 2027 Blueprint: send your own founder's letter email tonight

Your version arrived (the phone picture and the email file). This plan uses your version exactly and drops the one I built.

## What goes out

- **Your design, your words, your pictures, unchanged.** Nothing rewritten, nothing added under pictures.
- **Subject:** To the woman you are becoming
- **Preview line (from your file):** What would your life look like if you gave it the intention it deserved? A personal invitation for this Friday.
- Email only. No texts in this send; the text waits for the letter you are making.

## Three things in your file that I have to handle so it works in inboxes

1. **Pictures.** Your six pictures are packed inside the file itself. Gmail and Outlook do not show pictures stored that way, so people would see empty boxes. I will store the same six pictures online, untouched, and point the email at them. They will look identical.
2. **Buttons.** Both of your buttons ("Discover the evening" and "Discover the evening & reserve your place") go to the general Events page. I will point them straight at The 2027 Blueprint page so people land on the reservation in one tap. Tell me if you want them left on the Events page instead.
3. **Unsubscribe.** "Unsubscribe · Manage preferences" at the bottom is plain text in your file and does not do anything yet. I will make those words work as the real one-click unsubscribe, and the club's mailing address will appear in small type beside it, which the law requires on marketing email.

## Who receives it

- Members
- Non-member accounts
- **The list you transferred in**, which was left out of the last send. It holds 3,446 people; 3,159 can be emailed. Anyone already in the first two groups is removed so nobody gets it twice.

Skipped in every group: anyone who unsubscribed or opted out, blocked or invalid addresses, and anyone who already holds a place at the Blueprint.

One thing to know before you approve: the transferred list was kept out of earlier sends because many of its addresses bounced. Sending to all of it at once can make some inboxes treat the club's email as junk for a while. It is your call, and the plan includes the whole list as you asked. If you prefer, I can send only to the transferred people who opened or clicked an earlier email.

## When

- You said you want it out today. It is about 9 PM in Michigan.
- Step 1: I prepare it and show you the finished email exactly as an inbox will show it, at phone and computer size, with the real number of people in each group.
- Step 2: once you approve that preview, it sends right away tonight. If you would rather it land in the morning, say so at that point and I will set it for the time you pick.
- Nothing is sent before you approve the preview. No test messages go to real people.

## What stays as it is

- The two draft emails I made earlier stay unsent and untouched.
- The "reserve early" campaigns already running are not changed.
- Prices, the event page and reservations are not changed.

## Technical details

- Campaign Studio today only sends emails built from its own blocks. Add a way for a campaign to carry an owner-supplied finished email (stored on the campaign row), sent through the same path: per-person tracking, `_shared/marketingEmail.ts` footer and one-click unsubscribe, suppression checks, timed rounds, and the `exclude-paid:the-2027-blueprint` event tag. Requires one migration (new nullable column on `marketing_campaigns`) and a `campaign-studio` redeploy.
- Replace the six `data:image/jpeg` sources with hosted asset URLs (uploaded from the file, bytes unchanged); verify each returns 200. The file drops from about 1 MB to a few KB, which also avoids Gmail clipping.
- Rewrite only the two `href` values to `/events/the-2027-blueprint`; bind the "Unsubscribe · Manage preferences" text to the recipient's unsubscribe link rather than appending a second unsubscribe line.
- Check the two-column layout and the 480px phone rule render correctly in an inbox-style preview, with no sideways scrolling.
- Three campaigns: `active_members`, `non_members`, `email_list_non_members` (already excludes members and account holders). Confirm no overlap and report real counts before arming.
- Brand-word check runs on your wording for information only; nothing is rewritten. Anything it flags is reported to you.
- Record the rule in `supabase/functions/AGENTS.md`: an owner-supplied email is sent as given, with only image hosting, link targets and the unsubscribe link adjusted.
