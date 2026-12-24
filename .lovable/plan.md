# Two separate Storm Signature massage gift vouchers

## Gifts
- Emanoil Duma: one Storm Signature Massage — 60 minutes, $155.
- Ecaterina Duma: one Storm Signature Massage — 60 minutes, $155.
- Total: $310, with Clover recorded as the payment method based on the owner's report. Do not charge a card or create another payment.

The live menu confirms the regular price is $155 for this treatment. The existing-voucher lookup returned no vouchers under either recipient's name.

## Save and provide the codes
1. Recheck for existing matching vouchers to avoid duplicates.
2. Save two separate active gift vouchers together, each with its own unique code, $155 starting value and balance, recipient name, and the exact 60-minute treatment linked as full-service coverage.
3. Record that these are in-person gifts purchased for the parents, paid through Clover as reported by the owner. Leave unknown purchaser details, recipient emails and payment references blank; do not invent them or link accounts by name alone.
4. Do not add an expiry date, tip, appointment, email or text.
5. Read back both saved vouchers and confirm separate codes, recipient names, treatment, value, balances and Clover payment method. Give the owner both codes to put on the physical gifts.

## Booking later
Each parent can use their own voucher when they choose to book. Do not require them to book together. No shared-room booking is being made by issuing these gifts.

## Technical details
Use the existing `gift_cards` records with `payment_method = clover` and `purchase_source = front_desk`. Link `spa_service_id` and `covers_service_ids` to the live Storm Signature Massage — 60 service so each voucher covers that treatment. Keep the voucher records separate and preserve all existing records. No schema or app changes are required.
