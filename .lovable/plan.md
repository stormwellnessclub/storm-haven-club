# Turn gift cards into account credit that works like money

## What I found
- Balgis Fhasan's gift card **STORM-Y4VP-7PAB** is **$100**, unused and active (from Asmaa Abdel-Salam, Dec 5, "Happy Birthday!", expires Aug 5, 2027).
- It was sent to **drbalgis@pfdentalinc.com**, but her Storm account uses **balgishasan@gmail.com**. That is why it didn't connect to her account on its own.
- Today gift card codes only work for **online spa bookings**. Class passes, class offers, the shop, PT, events and the café have no place to use a code, and there's no "account balance" in the app. So I can't just move the $100 into credit yet: there's nowhere for credit to live and be spent.

## What I'll build
1. **Account balance** on every client's profile (members and non-members), shown in their portal as "Storm credit: $X" with a history of what it was used for.
2. **Add a gift card to my balance**: the client types the code in their portal while signed in, and the full remaining amount moves to their balance. Staff can do the same from the client's profile (for cases like Balgis where the email doesn't match). The code then shows as fully redeemed so it can't be used twice.
3. **Spend it like money** at checkout for class passes and class offers (Discovery, Movement Edit, etc.), Storm Shop, PT packages, event reservations and spa: a "Use my Storm credit ($X)" choice takes off up to the total, and the card is only charged for what's left. If credit covers everything, no card charge happens.
4. **Staff checkouts** (front desk charge cart and spa checkout) can also apply the client's balance.
5. **Balgis**: once built, I add her $100 to her account (balgishasan@gmail.com) from your request and mark her gift card redeemed. No email or text to her unless you ask.

## Safeguards
- Credit is only added by the signed-in owner of the code or by staff, never from an email match alone.
- Each use is locked so the same dollars can't be spent twice; if a card payment fails, the credit used is returned.
- Revenue reports keep counting the gift card when it was bought, not again when credit is spent, so nothing double-counts. Stripe charges name the items bought and show the credit applied.

## Technical details
- New `account_credit_ledger` (user_id, cents, kind: gift_card_load/spend/refund/adjust, source ids) + balance view; writes only through security-definer RPCs (`load_gift_card_to_credit`, `reserve_account_credit`, `release_account_credit`, `admin_adjust_account_credit`), row-locked.
- Checkout functions (`stripe-payment` class pass, `seasonal-class-checkout`, shop, PT, event tickets, spa) accept `use_credit`, reserve server-side, charge remainder, finalize/release on webhook outcome.
- Redemptions recorded in `gift_card_redemptions`; revenue ledger classifier treats credit spends as non-revenue tender.
- Tests: load sets card to 0 and balance +$100; double load refused; spend capped at balance; failed payment releases credit.
