# Fix: Nada Shatila (and 2 others) blocked at check-in

## What happened
- Nada's membership is fine: Gold, active, her yearly membership is paid in Stripe through Feb 24, 2027. Last check-in Dec 2.
- Her Kids Care monthly subscription ended in Stripe (we stopped Kids Care sales).
- The nightly billing check (runs ~4:20 AM) guesses that a member's *monthly* Stripe subscription is their membership. Nada pays yearly, so it picked her ended Kids Care subscription and marked her membership as "canceled" on Dec 9.
- Check-in refuses anyone whose membership billing is marked "canceled", so she's blocked.
- Same thing hit Jessica Dagenais (Dec 9) and Siham Aoun (Dec 8).

## Fix
1. Change the nightly check so it uses the membership subscription saved on the member first, and never treats a Kids Care (or other non-membership) subscription as the membership. Only fall back to guessing when nothing is saved.
2. For Nada, Jessica and Siham: re-read each one's real membership subscription in Stripe and set their billing status back to what Stripe says (only if Stripe shows it active). Nothing else on their records changes; no messages sent.
3. Confirm all three pass the check-in eligibility check, and re-run the nightly check once to make sure it doesn't flip them back.

## Technical details
- `supabase/functions/sync-membership-truth/index.ts`: pick `dues` by `m.stripe_subscription_id` and `annual` by `m.annual_fee_subscription_id` before the interval heuristic; exclude subscriptions whose items are Kids Care products/processing fees from the heuristic.
- Restore `members.subscription_status` for the 3 members from the live Stripe status of their stored `stripe_subscription_id` (not via billing status change; `status` stays 'active').
- Add a small test for the subscription-picking rule (yearly-dues member with an ended monthly Kids Care sub → dues = stored yearly sub).
