# Samar's gift card confirmation, and buyer access to their gift cards

## 1. Confirmation to Samar (sent once, only after you approve this plan)

No explanation of what happened. Approving this plan approves this exact wording.

Email to shannawi@outlook.com

Subject: Your gift card has been sent

> Hi Samar,
>
> Your gift card has been sent to Farah.
>
> To view your gift card and save it, you may access your member dashboard.
>
> If Farah did not receive it, please have them check their junk folder.
>
> [View my gift card]
>
> Storm Wellness Club

Text to (313) 247-8672

> Storm Wellness Club: Your gift card has been sent to Farah. To view your gift card and save it, you may access your member dashboard: https://stormwellnessclub.com/portal/gift-cards If Farah did not receive it, please have them check their junk folder. Reply STOP to opt out.

- One email and one text, to Samar only. Nothing is sent to Farah, and the gift email is not re-sent.
- Both are tracked (email opens and link taps, text delivery and link taps).
- Samar's account allows texts; the text goes through the normal consent check.
- No payment, gift card balance or code is changed.

## 2. Samar's dashboard

On the main dashboard, a buyer with a recent gift card sees a clear line for each one:

```text
Gift card for Farah
Email sent to farahhannawi@hotmail.com
December 25 at 6:04 PM
[View gift card]
```

It uses the saved sending record, so it shows "sent", "scheduled for ..." or "not sent yet" truthfully. This appears for every buyer, not only Samar.

## 3. Every buyer can open, download and send their own gift card

Today the My Gift Cards page only offers Preview and copy Code. Each gift card the person bought will get:

- View: the full gift card (recipient, code, amount unless hidden, message, expiry).
- Download: saves the gift card as a PDF to print or forward.
- Email it again: re-sends the gift email to the recipient's address on the card.
- Email a copy to me: sends the gift card to the buyer's own account email.
- Copy code (already there).

Rules:
- Only the person who bought the card (matched by their signed-in account, never by email alone) can use these.
- Cancelled, refunded or voided cards cannot be downloaded or sent.
- A scheduled gift keeps its date; "Email it again" appears only after it has gone out, so a surprise is not spoiled early. Download and "Email a copy to me" are available right away.
- Each buyer re-send is recorded and tracked like the original, and capped at a few per card per day so the recipient cannot be flooded.
- Gift cards sold at the desk with no buyer account are unchanged (staff re-send from admin as today).

Button labels above are the only new wording on the page; tell me if you want different labels.

## Checks

- A test for the rule: only the buyer can download or send, and blocked cards cannot be sent.
- Browser check on desktop and phone with a simulated buyer; no real emails or texts during testing.
- After sending Samar's messages, confirm from the records that exactly one email and one text went out and report their status.

## Technical details

- Dashboard notice and new actions read `get_my_gift_cards` (purchaser-keyed); reuse `giftCardDelivery.ts` for status wording.
- New server action for buyer sends: verifies `purchaser_user_id = auth.uid()` and card status server-side, reuses the existing gift email template, logs to `email_audit_log`, updates no balance fields, rate-limits by counting recent audit rows.
- PDF generated in the browser from the same card details (see in-app-file-downloads skill; iOS fallback).
- Samar's messages go through `send-email` and `send-sms` (no bypassConsent), with tracked links.
- Not published by me.
