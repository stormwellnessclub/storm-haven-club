# Fatmeh Ankouni — Black Friday 80-pack on a 7-payment plan

## What I found
- Fatmeh Ankouni (fatmehankouni@live.com) is a non-member with an account. She has no PT package right now.
- She has done 2 Semi-Private sessions so far: Mon Dec 7 and Thu Dec 10. Both show as completed and unpaid.
- The Black Friday Non-Member Semi-Private 80 Sessions package is $3,800 (normal non-member 80-pack: $4,000). It expires 279 days after purchase. The Black Friday window ended Dec 1, so this would be a staff-approved sale at the Black Friday price.

## What I'll do
1. Sell her the Black Friday Non-Member 80-pack at $3,800, set up as a 7-payment plan through the normal staff PT sale flow, so each payment shows clearly in Stripe as her 80-session package.
   - 7 payments of about $542.86 each (the last one adjusted by a cent so the total is exactly $3,800). The first payment is charged now to her saved card, then one a month.
2. Attach her Dec 7 and Dec 10 sessions to the new package so they count as paid. She'll have 78 sessions left.
3. Not send her any test messages. She'll only get the normal purchase receipt that every PT sale sends.

## Things to check before charging
- That she has a working card saved. If not, I'll stop and tell you so you can get her card.
- That the first payment goes through. If it's declined, nothing else changes and I'll tell you.

## Technical details
- Pack `babf8d77-…` (Black Friday Semi-Private 80 Sessions (Non-Member), 380000 cents); create pt_sale_intent with installment_count_override = 7 via the existing staff sale/payment-plan path (pt_build_plan_schedule_v3), not direct table writes.
- After the pass exists, link the two completed appointments (pass_id set, payment_status → 'pass') through the existing admin session-payment function so sessions_remaining = 78 with no double deduction.
