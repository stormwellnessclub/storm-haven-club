# Event reservations: member price for the member only

## What changes
- The reservation window clearly says which price you get: "Member price — $70" when a signed-in member is booking, "Non-member price — $95" for everyone else.
- When a member reserves more than one spot, the first spot (their own) is $70 and every extra spot for someone else is $95.
  Example: member books 3 spots = $70 + $95 + $95 = $260.
- The window shows that split line by line before checkout, so there are no surprises.
- Non-members pay $95 for every spot, as now.
- Staff selling at the desk follow the same rule.
- The Stripe receipt names each line: "The 2027 Blueprint — Member (1)" and "The 2027 Blueprint — Guest of member (2)".

## Applies to
All paid events with member and non-member prices, not only The 2027 Blueprint (matches the existing rule that member price is for the member's own purchase only).

## Technical details
- `create-event-ticket-checkout`: when isMember and qty > 1, send two Stripe line items (member_stripe_price_id × 1, non_member_stripe_price_id × qty-1); store per-ticket type in metadata; ticket rows created by `stripe-webhook` get ticket_type per attendee (first = member).
- `admin-sell-event-ticket`: same split.
- `BuyTicketsDialog.tsx`: show price label and itemized total from server-computed quote.
- Add a pricing test for 1, 2 and 3 spots, member and non-member.
- Nothing sent to anyone; no existing reservations changed.
