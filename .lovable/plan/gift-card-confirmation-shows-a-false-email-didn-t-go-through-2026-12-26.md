# Gift card confirmation shows a false "email didn't go through" message

## What I found

- Samar's gift to Farah (code STORM-7UNP-BHE4, $190) was paid and is active. The gift email to farahhannawi@hotmail.com is recorded as sent at 6:04 PM Michigan time on December 25, and Samar's receipt was sent one second later. Neither has an error recorded.
- The message on Samar's screen was wrong. After payment, the page asks whether the gift email went out. Since the December 25 security update, the gift is activated and emailed a moment later by the payment confirmation from Stripe, so the page asks too early, gets no answer, and shows the "didn't go through — our team will resend it" wording even though the email is sent seconds later.
- This affects every gift card bought online for immediate delivery, not only Samar's.

## Other gift cards

All gift cards bought online in the last several days were emailed, with no errors:

```text
Dec 25  Farah              sent 6:04 PM
Dec 24  Nabiha Rizk        sent
Dec 24  Moe Abbas          sent
Dec 24  Ali Rizk           sent
Dec 24  Marian Flaggs      scheduled, sent Christmas 9:00 AM
Dec 23  Sharon Wolverton   scheduled, sent Christmas 9:00 AM
```

The three in-person Clover vouchers (Emanoil Duma, Ecaterina Duma, MEM-87901) have no recipient email, so nothing was meant to be emailed. MEM-87901 is still waiting on the daughter's details.

I can confirm the emails left our system; I cannot see whether one landed in a junk folder.

## Fix

1. The confirmation page waits for the real result instead of guessing: after payment it checks again every couple of seconds (up to about 30 seconds) until the gift is activated and the email is recorded.
2. Once recorded, it shows the existing line "Gift email sent to …".
3. The "didn't go through — our team will resend it" wording appears only when the email truly failed.
4. While waiting, and if the result is still not known after 30 seconds, the page shows a neutral line instead of a failure. Proposed wording, for your approval:
   - "Sending the gift email to [email] now."
5. A small test covering: sent, still sending, really failed, scheduled.

No gift card, payment or customer record is changed. No email is re-sent to Farah unless you ask, to avoid a duplicate.

## Technical details

- `supabase/functions/confirm-gift-card-purchase/index.ts`: in the `alreadyProcessed` and `processing` replies, include `emailSent` (from `email_sent_at`) and a `processing` flag; no change to who may activate (still webhook/server only).
- `src/pages/GiftCardStore.tsx`: poll `confirm-gift-card-purchase` with the same payment intent and client secret until `emailSent`, scheduled, or timeout; add a third display state `emailPending`.
- Deploy `confirm-gift-card-purchase`.

## Optional ideas

- Re-send Farah's gift email once, if Samar's sister cannot find it in her inbox or junk folder.
- Show staff a "gift email not sent" flag in admin Gift Cards when a paid gift has no email recorded after a few minutes.
