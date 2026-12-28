# Aya Beydoun: monthly Silver at renewal

## Approved direction
Keep Aya on Silver and change membership dues from annual to the standard monthly rate only when her current paid annual term ends. The live standard Silver price is $200 per month, plus the club’s standard processing fee. Do not charge today.

## Verified current state
- Aya’s membership is active, Silver, with annual billing recorded in Lovable Cloud.
- Her live Stripe dues subscription is active, bills $2,400 annually, and has no attached schedule or pending update.
- Its current paid period ends February 8, 2027, at 11:54:57 PM Michigan time.
- A separate annual-fee subscription is linked to her account.

## Steps
1. Recheck Aya’s linked Stripe customer, dues subscription, saved payment method, live monthly Silver price, and current period end. Stop if ownership, billing state or timing has changed.
2. Schedule the switch now in Stripe on the existing dues subscription: retain the current annual phase through its exact paid-period end, then begin monthly Silver at $200 plus the standard recurring processing fee. No proration, immediate invoice, duplicate subscription or cancellation of membership.
3. Preserve existing collection settings and card. Keep the monthly phase renewing normally after the schedule releases it. Verify the processing fee using the existing gross-up calculation and a clearly labelled monthly fee price.
4. Check how the club’s billing records recognize the future monthly phase. Ensure they do not continue treating dues as annual after the transition, without prematurely changing the current term or removing founding history or privileges. Use the existing authorized path; if none supports this safely, report the blocker rather than bypass permissions.
5. Read back the live schedule, unchanged current period, monthly amount and first charge date. Verify the separate annual-fee and personal-training subscriptions remain untouched and the membership remains active.

## Boundaries
- No changes to the annual fee: it remains separate and annual.
- No changes to personal training, paid history, benefits, card, or other members.
- No email or text is sent by this request. Do not claim the switch is complete until Stripe read-back confirms it.

## Technical details
Use a Stripe subscription schedule adopted from the existing dues subscription, preserving current-phase settings and disabling proration at the transition. Retain the existing subscription ID. Inspect the actual billing-sync path before relying on phase metadata; do not assume it updates Lovable Cloud automatically. Any necessary app change requires focused checks and a test of renewal behavior; billing status changes remain restricted to apply_billing_status_change.
