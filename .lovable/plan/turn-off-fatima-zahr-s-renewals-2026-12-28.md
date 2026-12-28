# Turn off Fatima Zahr’s renewals

## Confirmed current settings
Fatima’s membership is active. Her linked live Stripe membership-dues subscription and annual-fee subscription both currently have automatic renewal enabled. Both billing periods end late on February 8, 2027, Michigan time.

## Requested change
1. Recheck that the two subscriptions still belong to Fatima’s linked Stripe customer and remain in live mode.
2. Set both subscriptions to stop at the end of their current billing periods, not immediately.
3. Read both subscriptions back and confirm automatic renewal is off, reporting their exact ending dates in Michigan time.
4. Keep her membership active through its current paid term. Leave Batoul’s settings unchanged.

## Boundaries
Do not charge, refund, remove her saved card, change pricing, end access immediately, or send email/text messages. Do not change code, deploy functions or publish the website. If either subscription has changed unexpectedly, stop and report it before proceeding.

## Technical details
Use Stripe’s end-of-period cancellation setting (`cancel_at_period_end = true`) on only the linked membership-dues subscription and annual-fee subscription. Do not use immediate cancellation or the app’s broader cancellation action. Verify both updates independently; if only one succeeds, report the partial result explicitly.
