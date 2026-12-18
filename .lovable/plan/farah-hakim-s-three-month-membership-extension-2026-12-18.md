# Farah Hakim’s three-month membership extension

Stripe currently shows Farah’s membership dues renewal on **February 5, 2027**. Three calendar months later is **May 5, 2027**, Michigan time. Her membership is active.

## Change

1. Use the existing staff billing-date action to postpone only Farah’s dues subscription to May 5, 2027, with no immediate charge or prorated charge.
2. Keep her membership active and her access unchanged. This is a membership extension, not a freeze.
3. Leave her separate annual-fee subscription and its current date unchanged. Do not refund prior payments or alter any outstanding invoices.
4. Read Stripe again to verify the new dues date and unchanged annual-fee date, then confirm the result to you. Verify the staff billing display reflects the new date.

## Technical details

- Use `stripe-payment` action `update_billing_anchor` for the dues subscription currently linked to Farah’s member record, after rechecking that link and the live renewal date.
- Pass `newBillingDate: "2027-05-05"`; the existing action parses the date and uses `trial_end` with `proration_behavior: "none"`.
- No new screen, subscription, database schema or automated client message is needed.
- If the live renewal has changed before execution, stop and recalculate the three-month extension from that date before proceeding.