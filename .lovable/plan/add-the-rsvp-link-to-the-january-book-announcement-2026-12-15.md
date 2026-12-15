# Add the RSVP link to the January book announcement

## What I found

- The announcement is scheduled for 9:00 AM today (Michigan time) and has not gone out.
- The email already has a button, "Reply for January 14", and the text ends with "Tell us you're coming:" plus a link. Both open the top of the Higher Self Society page, so a member has to scroll down to find where to reply. Neither one says "RSVP".
- Members reply in the sign-up section of that page (join, "Can't make it"). That section has its own address: stormwellnessclub.com/rituals/higher-self-society#join

## What I will change

1. Email
   - Rename the button to "RSVP for January 14" and point it straight at the reply section.
   - Add one line above the button: "RSVP here so we can set your place:" followed by the link written out, for people whose email hides buttons.
   - The flyer picture in the email opens the same RSVP link when tapped.

2. Text
   - New wording: "Higher Self Society: the votes are in. Our January book is The Power of Now by Eckhart Tolle. We gather Thursday, Jan 14, 7–9 PM at Storm Wellness Club. RSVP: stormwellnessclub.com/rituals/higher-self-society#join Reply STOP to opt out."
   - The beige flyer stays attached.

3. Check before 9 AM
   - Open the RSVP link the way a member would and confirm it lands on the reply section, not the top of the page. If it does not jump there, I will make the page scroll to that section when opened from the link.
   - Read the saved email and text back to confirm the new link is in both and the 9:00 AM timer is still set.

## What stays the same

- Send time (9:00 AM today), the people receiving it, the subject line, the flyer, and the rest of the wording.
- Nothing is sent early and no test messages go to members.

## Still needed from you

- Publish before 9 AM, so the live page shows The Power of Now when members tap the link.

## Technical details

- Update the scheduled `marketing_campaigns` row `02cb31df-eb0e-4367-877e-bc043ed14a1b` in place (blocks: image link, new text block, button label and url; `sms_body`). The send reads the row at 9 AM, so the timer `mkt-camp-02cb31df-…` does not need to be reset.
- If the `#join` anchor does not scroll on first load, add a small scroll-to-hash effect in `src/pages/HigherSelfSociety.tsx`.
