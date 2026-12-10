# Mark Siham Aoun as cancelled

Siham Aoun's member record currently says "active" (confirmed just now), even though she has cancelled.

## Steps
1. Check her plan in Stripe to confirm it is cancelled, and note the date it ended.
2. Change only her membership status to "cancelled" and record that date as her end date.
3. Keep everything else: her history, visits, payments and notes stay exactly as they are.
4. Send her no emails or texts.
5. Confirm she no longer shows in active member lists and that check-in still turns her away.

## Technical details
- members row `bf5a2930-8495-4eae-be77-23390eca681f`, subscription `sub_1T93V9LyZrsSqLhsPXmF7NCG`.
- This is a staff decision, not a billing change, so it does not go through `apply_billing_status_change` (that only switches between active and past_due).
