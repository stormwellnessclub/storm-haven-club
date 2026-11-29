# Seasonal Edit: flyer, non-member send, and a second member text

The text that already went out stays as it is. Nothing is sent until you approve the exact wording and see a test on your own phone or inbox.

## 1. Flyer for you to review first
- Use your two new pictures as they are, with no changes to the photos:
  - The tall one ("The Strength Edit • The Movement Edit • The Aella Edit") for the email and the printable flyer.
  - The squarer one ("Personal Training • Movement • Spa") for the texts, because it shows clearly on phones.
- Add only a short wording strip below the picture with the offer details and the link.
- Wording follows the approved Seasonal Edit style: named "The Seasonal Edit", "Available in limited quantities", closes Monday, Nov 30. No "sale", no "free", no processing-fee mention.
- Two versions on one page so you can pick: Members (member pricing) and Non-members (listed pricing).
- Saved to your Files so you can open it and approve or ask for changes.

## 2. Second text to members (clear, no appointment confusion)
Draft wording for your approval:

"Storm Wellness Club: The Seasonal Edit ends tomorrow, Mon Nov 30. Members can still book a massage, training or classes at Seasonal Edit pricing: [offer link] Reply STOP to opt out."

- Goes only to opted-in active members, through the normal text sender with consent checks.
- Includes the approved flyer picture.
- Test to your phone first, then the members send after you say go.

## 3. Email and text to non-members
- Email: Campaign Studio email to non-member clients and contacts who have not unsubscribed, with the flyer and the offer link, one-click unsubscribe included.
- Text: same style as the member text but with non-member wording, only to people who agreed to texts. Account opt-outs and STOP always win.
- Test to you first, then send after approval.

## Technical details
- Built and sent from Campaign Studio (`marketing_campaigns` + `campaign-studio`), emails via `_shared/marketingEmail.ts`, texts via `send-sms` without bypassConsent.
- Flyer saved under /mnt/documents/marketing/.
- Member audience excludes cancelled members; non-member audience excludes current members and de-dupes emails.
