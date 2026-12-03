# Send tonight's Higher Self Society announcement (Dec 3, 7 PM)

## Recipients
- Source: the Higher Self Society book-club signup list only (22 people, 22 unique emails), whether or not they're marked VIP.
- Not used: RSVP list, general club mailing list, event-page reservations.
- Email: all 22, minus anyone who unsubscribed from marketing email.
- Text: 21 have a phone on file and a valid text opt-in today; anyone opted out is skipped automatically.

## Email
- Subject: Tonight at 7 | Higher Self Society: The 48 Laws of Power
- Content: the beige-writing flyer (Higher_Self_Society_Email_Invite.png) shown inline, full width, scaling to phone and desktop screens. No RSVP buttons or extra wording. Standard unsubscribe footer stays.

## Text
- The burgundy flyer attached as a picture message, with your exact wording:
  "Higher Self Society meets tonight at 7 to discuss The 48 Laws of Power. We'll explore a few of Greene's most compelling ideas and talk about how they show up in real life—ambition, influence, relationships, and the choices we make. A few members let us know they're still finishing the book, so we'll start with a little context before opening the conversation. See you tonight!"
- Standard "Reply STOP to opt out" line added by the texting system (required).

## Steps
1. Upload both flyers so they can be shown in email and text.
2. Send a proof email and proof text to you (storm@stormwellnessclub.com and your phone) only.
3. After you say "send it," send to the 22 / 21 recipients and report delivered and failed counts.

## Technical details
- Build in Campaign Studio (marketing_campaigns + campaign-studio), new audience `hss_signups` reading higher_self_society_interest, lowercase-email dedupe; email body is a single full-width responsive <img> (width:100%, max-width:600px, height:auto) via `_shared/campaignRender.ts`; texts through send-sms with MediaUrl, no bypassConsent.
