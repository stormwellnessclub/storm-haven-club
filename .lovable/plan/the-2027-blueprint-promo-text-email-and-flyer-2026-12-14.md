# The 2027 Blueprint: promo text, email and flyer

Event: The 2027 Blueprint, Fri Dec 18, 5:30–7:30 PM, 24 spots, $70 members / $95 non-members, page stormwellnessclub.com/events/the-2027-blueprint.

## Next step: email picture, nothing sent
- I build the email in Campaign Studio as a draft, with your approved square flyer at the top, and show you a picture of exactly how it looks, plus the exact text.
- Nothing is sent until you say "send".

## 1. Previews first, nothing sent
- Email draft in Campaign Studio, using the club's normal brand-locked email look, with a one-click unsubscribe.
- Text draft (short, one link, opt-out line).
- Wording follows the brand voice: no "free", no "sale", no "buy tickets", no emojis. Draft:
  - Text: "Storm Wellness Club: The 2027 Blueprint, a guided vision board evening. Fri Dec 18, 5:30–7:30 PM. 24 places. Reserve: [link] Reply STOP to opt out."
  - Email subject: "The 2027 Blueprint — Friday, December 18"
  - Email body: what the evening is, time, place, member and non-member price, limited to 24, "Reserve your place" button.
- I show you a picture of the email and the exact text. You approve or edit.

## 2. Flyer — approved (version 2, your vision board photos)
- Real Storm Wellness Club photo and real logo, brown/cream/burgundy/gold palette, typed wording (no computer-made images).
- Two sizes: Instagram post (square) and Story (tall). Saved to your Files; also used at the top of the email if you like it.
- You review before it's used anywhere.

## 3. Send, only after you say "send"
- Audience (owner chose everyone): everyone opted in to marketing (members, non-members, imported contacts), opt-outs and blocked people left out, de-duplicated.
- Sent through Campaign Studio so results (opens, clicks, reservations) are tracked.
- Option: send now, or schedule (e.g. Monday morning).

## Technical details
- Campaign Studio `marketing_campaigns` row + `campaign-studio` function; email via `_shared/campaignRender.ts`; texts via `send-sms` with consent checks.
- Flyer rendered from HTML with real assets to PNG, saved in /mnt/documents.
