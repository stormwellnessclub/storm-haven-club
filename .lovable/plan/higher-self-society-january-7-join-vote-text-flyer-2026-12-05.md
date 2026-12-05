# Higher Self Society: January 7 "Join & vote" text flyer

## What you'll get
1. **A flyer image** for texts, in the same burgundy and gold Higher Self Society style as the December 3 flyer. It uses type only, with no computer-made pictures.
   - Header: Higher Self Society
   - Headline: Thursday, January 7 · 7 PM
   - Line: Join us and help choose our next book
   - Small row of the 10 ballot titles, new books first
   - Footer: Voting closes Friday, December 18 · stormwellnessclub.com
2. **The text message** that goes with it (draft):
   > Higher Self Society returns Thursday, January 7 at 7 PM. Members, sign up and vote for the book we'll read next. We've added new titles like The Power of Now, Dopamine Nation and The Four Agreements. Voting closes Friday, Dec 18. Join & vote: https://stormwellnessclub.com/rituals/higher-self-society#next-round
3. **A proof to you only.** I show you the flyer here and text the flyer and message to the club's own phone. No member gets anything.

## After you approve the proof
- I send it through Campaign Studio to members only, and only to people who agreed to receive texts.
- The page must be published first so the link shows the ballot.

## Rules followed
- No "book club," "free," "sale" or RSVP wording.
- Brand voice and burgundy palette from your saved rules.

## Technical details
- Make the flyer as a PNG with Python/Pillow, using the existing Society fonts and colors (gold #C9A45C on burgundy). Save it under /mnt/documents and upload it as a Campaign Studio media asset.
- Send the proof through the `campaign-studio` test send, which goes to the caller's own phone through send-sms.
- Recipients for the real send (later): active and frozen members with SMS consent, de-duplicated and excluding cancelled members.
