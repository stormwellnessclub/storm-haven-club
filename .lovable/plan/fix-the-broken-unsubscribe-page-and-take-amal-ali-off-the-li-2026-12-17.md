# Fix the broken unsubscribe page and take Amal Ali off the list

## What I found

- Amal Ali (amalzali@outlook.com) is still on the email list. She came in with the imported contact list in May and has not been recorded as unsubscribed.
- The "Unsubscribe" link at the bottom of your emails is broken for anyone who taps it. It opens a page of raw code instead of the page with the Unsubscribe button, so the person can never press the button. This is exactly what she described. I opened the link the way her phone does and saw the same thing.
- The unsubscribe button built into mail apps (the one Gmail, Apple Mail and Outlook show at the top of an email) does work. That is how the 50 people already recorded got off the list.
- Her reply asking to be removed was not picked up automatically. The system only recognises very short replies such as "unsubscribe" or "please remove me". Hers was a full sentence, so it was treated as a normal message.

## What I will do

1. Take Amal Ali off the marketing email list straight away. Her receipts and booking emails are not affected, and no record of her is deleted.
2. Replace the broken page with a proper unsubscribe page on stormwellnessclub.com, with the same wording it was meant to show:
   - "Unsubscribe from our emails?" with her email address and one Unsubscribe button
   - "You've been unsubscribed" with a Resubscribe button
   - "This link isn't valid" for a bad link
3. Make every unsubscribe link already sitting in people's inboxes lead to the new page, so old emails work too.
4. Keep the mail-app unsubscribe button working exactly as it does now.
5. Recognise unsubscribe requests written as a sentence. Any reply whose new text asks to unsubscribe, be removed or be taken off the list is recorded as an opt-out. If the reply is only that request it stays out of your admin inbox, as you asked before. If it also says something else, it is recorded and still shown to you.
6. Look through the records of the last 30 days for other people who opened the broken link and are still on the list, and give you that list. I will not unsubscribe them without your say, because some openings are automatic security checks by mail programs.
7. Try the whole thing with a club test address: tap the link, see the page, press Unsubscribe, confirm the address is skipped by the next send, then resubscribe it. No real person is emailed.

## What you need to do

- Publish once after this is built, so the new page is live before old links start pointing to it.

## Technical details

- Cause: `email-unsubscribe` returns HTML, but the functions host serves it as `text/plain` with `nosniff` and a sandbox policy, so browsers print the markup.
- New public route `/unsubscribe` (lazyPage in `src/App.tsx`, no window access during render) reads `e` and `t`, and calls `email-unsubscribe` for JSON: `status`, `unsubscribe`, `resubscribe`. It never unsubscribes on load, only on the button, so link scanners cannot opt people out.
- `email-unsubscribe`: GET without JSON accept answers 302 to `https://stormwellnessclub.com/unsubscribe?e=…&t=…`; POST from mail apps (RFC 8058) unchanged; add CORS and JSON responses; token check unchanged.
- `_shared/marketingEmail.ts`: footer link points to the site page; `List-Unsubscribe` header keeps the function URL.
- `_shared/unsubscribeReply.ts`: broaden the request pattern to sentences; return "only a request" vs "request plus other content" so `receive-email` can record both and suppress only the first. Add tests using her exact message.
- Order: build page, publish, then deploy the function redirect, so no link ever points to a page that is not live.
- Amal's row is updated with a data change (`opted_in_email=false`, `unsubscribed_at=now()`), not a migration.
- Update `supabase/functions/AGENTS.md` email rule with the site-page link.
