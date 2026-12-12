# Mariam Hammoud — paid-in-full receipt preview (nothing sent)

## What happens
1. Build a preview of Mariam's receipt using the club's regular "Payment Receipt" email, with the same logo, heading, beige Receipt Details box, wording and footer.
2. Fill in:
   - Description: Silver membership: remaining 6 months paid in full (January–June 2027)
   - Amount: $1,200.00
   - Payment Date: the date the owner charges her card (shown as today until she says otherwise)
   - Next Billing: none (the line is hidden)
   - Payment Method: Card •••• 2863 (the card brand is added if the owner names it)
3. Show the owner an exact picture of the email. Nothing is sent to Mariam.
4. Send the email only after the owner says "send".

## Not changed
- Mariam's Stripe pause (January–June skipped) stays as it is.
- No charge is made by me, no messages go out and no records are edited.

## Technical details
- The preview is rendered from the existing `charge_confirmation` HTML in `supabase/functions/send-email/index.ts`, filled with the values above and screenshotted. It's saved to /mnt/documents for the owner to view.
- No call to send-email until the owner explicitly approves sending.
