# Move Maryam Hachem from Diamond to Silver starting December 9

## What she has now
- Maryam Hachem (maryamhkarout@gmail.com, STM-000094): active Diamond, billed monthly at $500.
- Next payment: December 9. Nothing is scheduled to change yet.

## The catch with the usual "next cycle" button
The admin "schedule for next billing cycle" option switches the tier only after the next payment goes through. If we used it, the **December 9 payment would still be Diamond ($500)**, and Silver wouldn't start until January 9.

## What I'll do instead
1. Change her Stripe subscription to the Silver price ($200/month, plus the usual processing-fee line) with **no partial-month charge or credit**. Her December 9 bill comes out as Silver, and she isn't charged anything today.
2. Keep her as Diamond in the club system until December 9, so she keeps Diamond benefits through the month she already paid for.
3. Schedule the switch so the December 9 payment moves her to Silver in the system, with Silver monthly credits from then on.
4. Log a note on her profile: "Downgrade Diamond → Silver requested by member, effective Dec 9, 2026."

## What does not happen
- No charge, refund or message to Maryam.
- Her annual fee subscription (next due Feb 9, 2027) stays the same.

## Technical details
- Use the scheduled path: set `pending_tier_change = 'Silver'` on her member record. Then update subscription `sub_1Sym8NLyZrsSqLhsRQ3PPu1C` so it swaps the main price item (and the fee line) to the women's Silver monthly prices with `proration_behavior: 'none'`, the same swap the webhook does.
- Before writing, confirm that the stripe-webhook pending-tier block (around line 3288) handles a subscription already on the Silver price without error or a second swap. Then preview the upcoming invoice in Stripe to confirm the Dec 9 amount.
- Read back the member record and the Stripe subscription afterwards.
