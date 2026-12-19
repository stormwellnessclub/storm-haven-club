# Blueprint guest form on every reserved guest's dashboard, open now

## What you asked for
1. Everyone who reserved a place at The 2027 Blueprint sees the guest form on their dashboard, the way a spa intake form shows up, and can fill it out starting now.
2. The email and the text with each guest's own link are set up and ready to send.

## What I found
- 14 paid places have a form waiting. None has been filled out and no message has gone out.
- Today the form only appears under "Forms" on the Profile page, and only after the messages are approved. That approval is still off, so right now no guest can see it in their account.
- 9 of the 14 places belong to someone with an account, so they will see it on their dashboard. The other 5 reserved without an account (or are a second seat for a friend), so the only way they reach the form is the link in the email and text.

## What I will build
1. **Dashboard card for reserved guests.** On both the member dashboard and the non-member dashboard, near the top, a card for anyone with a paid place:
   - the event name and date
   - "Not completed" or "Completed"
   - one button using your approved words, "Personalize My Vision Board", which opens their own form
   - when someone reserved two places, the form shows a tab for each guest, as it does now
   - the card goes away after the event
   No new wording is added; it uses only the event name and your button text.
2. **Open from now, separate from sending.** Seeing the form in the account will no longer wait on the messages being approved. I will switch it on for the Blueprint event as soon as this is built. The Profile "Forms" row follows the same switch.
3. **Email and text ready to send.** Your approved email ("A little preparation for Friday") and matching text are already built with each guest's private link. I will confirm that the 14 are lined up correctly (one message per person, both seats on one message for the person who reserved two) and that the links open the new form on the live site.
4. **Sending.** I will not send until you say "send it". Once you do, the 14 reserved guests get the email and text, and anyone who reserves after that gets it automatically.

## How I will check it
- Sign in as a stand-in guest with a reservation and confirm the card shows on both dashboards, opens the right form, and changes to "Completed" after submitting.
- Confirm a person with no reservation sees no card, and that nobody can reach another guest's form.
- Stand-in data is removed afterwards; no real guest is messaged.

## Where things are today
- The site is already up to date (last published a few minutes ago), which is why there is nothing to publish right now.
- The look-only page is live at stormwellnessclub.com/events/the-2027-blueprint/preparation-preview. It is not in any menu; people reach it from the link in the email and text.
- Each reserved guest's private form opens from their own link. Staff see all answers under Events, The 2027 Blueprint, Guest Preparation.

## What you need to do
- Publish once more after I finish this, so the new dashboard card shows for guests. The Publish button will have something to publish then.

## Not changed
- The look-only invitation for active members and non-members stays as two unsent drafts. Its page is now live, so those can go out whenever you say.
- Unfinished-checkout reminders stay off until you give the wording.

## Technical details
- Migration: add `events.intake_portal_open boolean default false`; `my_event_intake_forms()` gates on `intake_portal_open OR intake_outreach_approved` instead of `intake_outreach_approved` alone (still `t.user_id = auth.uid()`, paid, non-gift; no email matching). Extend `staff_update_event_intake_settings` and the Guest Preparation settings with the switch. Set it true for event `231e6465-7831-4541-acab-c802134ba56a`.
- New `src/components/events/MyEventFormsCard.tsx` using a shared `useMyEventIntakeForms` hook (also used by `MyFormsCard`); mounted in `src/pages/member/Dashboard.tsx` and `src/pages/portal/Dashboard.tsx`; hidden when the list is empty or the event has passed.
- `event-intake-outreach` and the automatic send in `send-event-ticket-confirmation` stay gated on `intake_outreach_approved` (unchanged, off).
- Small test for the card's visibility rule in `src/lib/eventGuestPrep.ts`; Playwright check on both dashboards with a hidden stand-in event.
