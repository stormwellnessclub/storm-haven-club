# Unfinished checkout outreach, in one place

Your brief is clear and I will follow it as written. One thing is missing from it: it says to use "the exact approved copy supplied for each booking category", but the file has the rules only, no email wording. I will not write the wording myself. Each category stays switched off until your wording for it is in.

## What exists today (checked)

- Event reservations: tracking was added tonight. It is switched off, set to one reminder after 60 minutes, and has sent nothing.
- Class passes: reminders are live now and go out at about 1 hour, 24 hours and 72 hours (three emails), with wording written earlier, not from this brief. 498 unfinished class pass checkouts are on record. A check runs every 15 minutes all day.
- Mother's Day vouchers and membership applications: reminder emails that staff send by hand.
- Spa online bookings: unfinished card holds are recorded with the reason they stopped, but nobody is followed up.
- Personal training packages, gift cards, Aella Sculpt, Seasonal Edit and other purchases: no follow-up.
- Each of these is a separate piece with its own wording and its own screen. There is no single place to see them.

## What I will build

### 1. One outreach system for every category

Six categories, each with its own template: event reservations, spa treatments, fitness classes, personal training packages, membership checkout, other retail or service purchases.

- A single event or service can have its own wording that replaces its category's wording.
- The existing event and class pass pieces are folded into this one system rather than kept alongside it. No second email engine, no new customer records, no change to how payments work.

### 2. Timing and rules, exactly as in your brief

- First follow-up 2 hours after an unfinished checkout. Second follow-up 24 hours after the first, only if she still qualifies. Never more than two.
- Right before each send the system rechecks: has she paid, is she booked, is the place or time still available.
- Stops the moment she completes her reservation.
- If the event is full or over, or the spa time has been taken, no email goes out that suggests it is still held.
- Repeated attempts by the same person for the same thing count as one journey, so no duplicate emails.
- A declined card and a payment still in progress are recorded as their own states and do not get the "unfinished" email.
- Unsubscribes, marketing consent, blocked people and bad addresses are respected, and the reason someone was skipped is recorded.
- Timers are set per checkout and remove themselves, so nothing runs around the clock when there is no work. The class pass check that runs every 15 minutes is retired.

### 3. The email itself

- Your real logo, the site's typefaces and palette, written and laid out like a personal note from the club.
- Filled in from the records: first name, the actual event or service name, its photograph, date, time, and a link that takes her back to finish.
- One button. No countdown, no "only X left", no discount, no cart graphics, no emojis.
- Every email carries one-click unsubscribe and records opens and clicks.

### 4. Where you and staff manage it

A new "Unfinished checkouts" area inside Campaign Studio:

- The list of unfinished checkouts with category and the event or service.
- Each person's outreach history: scheduled, sent, opened, clicked.
- Who completed after outreach, and the revenue recovered (taken from the revenue records, not added up separately).
- Delivery failures, unsubscribes, and the reason for anyone skipped.
- Templates: preview, edit the wording, switch a category on or off, add custom wording for one event or service, all without code.

The old class pass screen points to this area.

### 5. Testing before anything is switched on

Tests for every rule: who qualifies, paid in the meantime, place no longer available, repeated attempts, declined versus unfinished, unsubscribed, two-email limit. Then a test send to your own address only. No client receives anything during testing.

## What changes for clients the day this goes in

- Class pass reminders drop from three emails to two (2 hours and 24 hours), and pause until your class wording is in.
- Nothing else is sent until you switch a category on.
- The people who already have unfinished checkouts on record are not emailed after the fact unless you ask for that.

## What I need from you

- Your approved wording for each category you want live (subject, the note, and the button words), for the first and the second follow-up. Event reservations first if you want the vision board evening covered before Friday. You can paste it in chat or type it into the template screen once it exists.
- Whether texts are part of this. Your brief describes emails only, so I will build email only unless you say otherwise.

## Technical details

- New tables: `checkout_outreach_templates` (category, optional `override_kind`/`override_id`, step 1 and 2 subject/body/button, `enabled`), `checkout_outreach_journeys` (category, source table and id, lowercase email, item reference, `state`: unfinished / failed_payment / pending_payment / completed / suppressed, `suppress_reason`, unique on category + item + email), `checkout_outreach_sends` (journey, step, due, sent, delivery state). Admin/manager read; writes through service role and checked functions only.
- Sources feed journeys by trigger or at checkout creation: `event_tickets` pending, `pending_class_pass_checkouts`, spa guest checkout holds, `pt_sale_intents`, application card step (`application_submit_attempts`), and gift card / Aella Sculpt / Seasonal Edit / shop checkouts as "other".
- One function `checkout-outreach` (internal token) claims a send, rechecks payment against Stripe and availability through the existing shared helpers, renders with the brand-locked renderer in `_shared/campaignRender.ts`, sends with `_shared/marketingEmail.ts`. Self-removing one-time `pg_cron` timers per send, as campaigns use.
- Retire: `event-checkout-reminder` tables' timer path (data kept, marked deprecated), cron `process-abandoned-class-pass-checkouts`, and the fixed wording in `send-class-pass-abandoned-reminder`; Mother's Day and application manual senders stay as staff actions but read their wording from the same templates.
- Recovered revenue reads `revenue_ledger` joined to the completed journey's payment.
- Opens and clicks go through the existing `campaign-track`; unsubscribes through the existing marketing opt-out.
- Nothing is deleted; old tables keep their rows and get a deprecation comment.
