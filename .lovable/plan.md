# The 2027 Blueprint: guest list and print-request form

## Where the event stands right now

- Friday, December 18, 5:30 to 7:30 PM. 24 places.
- 12 places are reserved and paid: 7 members, 4 non-members, and 1 guest brought by a buyer.
- 12 places are still open.
- 6 more people started reserving but did not finish paying. They are not counted and will not get the form unless they complete their reservation.

## What I will build

### 1. A personal form for every guest

Each reserved guest gets her own private link. No sign-in or account is needed; she taps the link and fills it in on her phone. She can come back to the same link and change her answers until the cut-off.

Proposed questions (change, add or remove any of these):

1. Your name (already filled in from her reservation)
2. Your favorite color or colors
3. Your horoscope sign (pick from the twelve signs)
4. What would you like us to print for you? Add pictures or files (photos, screenshots, PDFs), up to 10
5. Links to anything you would like printed (Pinterest pins, Instagram posts, web pages)
6. Words, quotes or names you want on your board
7. Anything else you would like us to know about you

Only her name is required, so nobody gets stuck. The form uses the same espresso and cream look as the event page, with no extra wording beyond the questions.

For the one guest seat bought by someone else, the buyer receives a separate link for her guest.

### 2. One organized list for you and staff

On the staff page for this event, a new "Guest list and print requests" section:

- The count at the top: reserved, open, forms filled in, forms still missing.
- One row per guest: name, member or non-member, phone, email, form filled in or not.
- Open a guest to see all her answers, her links (clickable) and her uploaded files (viewable and downloadable for printing).
- "Print this list" gives one clean sheet per guest for the print prep.
- "Send the form again" for anyone who has not filled it in.

### 3. Sending the form to guests

- The 12 guests reserved now get one email and one text with their private link. Texts go only to people who agreed to texts.
- Anyone who reserves after this gets the form link automatically right after paying.
- Nothing is sent until you approve the wording below.

Proposed email subject: Your 2027 Blueprint print requests

Proposed email: "We are preparing custom items for your evening at The 2027 Blueprint. Tell us a little about you and send us anything you would like printed ahead of time. There will also be a print station during the event." followed by a "Fill in my form" button.

Proposed text: "Storm Wellness Club: We are preparing custom items for your 2027 Blueprint evening. Tell us about you and send what you would like printed: [her link]"

### 4. Cut-off

Proposed: forms close Thursday, December 17 at 8 PM, so there is time to print on Friday. After that the form shows that requests are closed and reminds her of the print station. Tell me if you want a different time.

## What I need from you when approving

- Any changes to the seven questions.
- Any changes to the email and text wording.
- The cut-off time, if not Thursday 8 PM.

## What stays the same

- The event page, prices, places, checkout and existing reservations are untouched.
- No one outside the paid guest list is contacted.

## Technical details

- New table `event_intake_forms`: one row per paid `event_tickets` row (unique `ticket_id`), `event_id`, unguessable `access_token`, `answers` jsonb, `files` jsonb, `submitted_at`, `link_sent_at`. RLS: staff read only; all guest access goes through the function.
- Private storage bucket `event-intake-uploads` (images and PDF, 15 MB per file); staff view files through short-lived signed links.
- New public edge function `event-intake`: actions `get`, `save`, `upload_url`, each verified by the token; inputs validated with zod; links must be http/https; closed after the cut-off stored on the event (`details`-independent new nullable column `intake_closes_at` on `events`).
- New public page `/events/blueprint-form/:token` (lazyPage, excluded from sitemap and prerender list, noindex).
- `EventDetail.tsx`: guest list and print requests section using a shared hook; print view in an isolated document.
- Form link sending: `send-email` for people on record plus `send-sms` (consent-checked, never bypassed); `stripe-webhook` ticket fulfillment creates the form row and sends the link once per ticket (deduplicated by `link_sent_at`).
- Tests for token access, cut-off and file limits.
