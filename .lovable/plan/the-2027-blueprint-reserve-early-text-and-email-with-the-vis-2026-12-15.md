# The 2027 Blueprint: "reserve early" text and email with the vision board

## What you asked for
A text and an email to all members and non-members, with the vision-board mock-up, asking people to reserve ahead of time because custom items are being made and you'll be emailing guests for their print requests.

## Order of work
1. Confirm the reservation fix (plus and minus buttons, guest names) is on the live site. Nothing is sent until a reservation for two works on stormwellnessclub.com. This needs you to publish first.
2. Set up two sends in Campaign Studio, one for members and one for non-member accounts, each with a text and an email.
3. Leave out anyone who already holds a paid place for the Blueprint, so they aren't asked to reserve again.
4. Send both as soon as steps 1 to 3 are done. Texts go out gradually (about 300 an hour), emails right away.
5. Report back with how many texts and emails went out, and where to see opens, clicks and reservations in Campaign Studio, Results.

## Who gets it
- Members: active and frozen members.
- Non-members: everyone with a non-member account.
- Texts only go to people who agreed to texts; anyone who opted out or unsubscribed is skipped, as always.
- Not included: the imported email list (people with no account). Say so if you want them to get the email too.

## The picture
The vision-board mock-up you approved, unchanged, at the top of the email and attached to the text. It links to the Blueprint page. No caption or note under it.

## The wording (please approve or change; I will use exactly what you approve)
I wrote these from what you told me. Nothing else will be added.

Text:
> Storm Wellness Club: We're having custom items made for everyone coming to The 2027 Blueprint, Fri Dec 18, 5:30 PM. Reserve early so we can ask which prints you'd like and have them ready: https://stormwellnessclub.com/events/the-2027-blueprint Reply STOP to opt out.

Email subject:
> The 2027 Blueprint: reserve early

Email, under the vision board:
> **Reserve your place early.**
>
> We're having custom items made for everyone coming to The 2027 Blueprint. Once you reserve, we'll email you to ask which prints you'd like, so they're ready when you arrive.
>
> There will be a print station that evening as well. The sooner you reserve, the more we can have ready for you.
>
> When: Friday, December 18 · 5:30–7:30 PM
> Where: Storm Wellness Club
> Your place: Members $70 · Non-members $95
>
> [Reserve your place]

The "ends with Reply STOP" line on the text and the unsubscribe link at the bottom of the email are required and stay.

## What I will not do
- No test sends to real people, and nothing sent twice.
- The two unsent "Tuesday reminder" drafts already in Campaign Studio ("Don't resolve. Decide.") stay untouched and unsent.
- No change to the Blueprint page, prices or reservations.
- The follow-up email asking guests for their print requests is not part of this; tell me when you want it and what it should ask.

## Things to know
- Members and non-member accounts also got a Blueprint text on Monday. You've said there is no limit on promo texts, so this goes ahead.
- Monday's texts went without the picture because the picture box was left empty. This time the picture is set on both sends and I'll check it before sending.

## Technical details
- Two `marketing_campaigns` rows (audience `active_members`, `non_members`), `event_tag` `the-2027-blueprint`, `send_email` and `send_sms` on, blocks: image, heading, two text, details, button, signature; `sms_image_url` set to a JPEG export of the vision board (under 1 MB, since the PNG is 2.7 MB) uploaded as a public asset.
- `campaign-studio`: add an optional per-campaign exclusion of people holding a `paid` `event_tickets` row for the tagged event (matched by `user_id` or lowercase buyer/attendee email), applied to both email and text; add a small test for it; deploy.
- Send through the existing `send` action (send-sms, consent checked, no bypass; marketing email with one-click unsubscribe). One link in the text, under 320 characters.
- Live check for step 1: load the live Blueprint page at phone size, open the reservation box, confirm the plus button shows 2 and the Guest box, stop before payment.
