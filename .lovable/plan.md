# Teresa: Nov 21 add-on, mark 2 appointments complete, Nov 16–29 pay log

## 0. Add Nov 21 add-on massage (Teresa)
- Sat Nov 21, 1:30–2:30 PM, Storm Signature Massage 60 with Teresa, under Tyler Lacy's account (his group's last-minute 4th person)
- Marked paid cash $155 and completed. No text or email to Tyler or anyone.
- Result for Nov 21: Teresa 2 massages + 1 facial, Arleacia 2 massages.

## 1. Mark completed (no messages, no charges)
- Fri Nov 27, 4:30 PM: Taylor Shipp, Storm Signature Massage 60
- Fri Nov 27, 5:45 PM: Torrie Taylor, Storm Signature Massage 60
Status changes to completed with today's completion time. Payments ($120 each, card) and tips ($0) stay as they are. No email or text goes out.

## 2. Pay log PDF for Teresa, Nov 16–29
- 17 completed appointments (date, time, client, service, minutes), 18.5 hours × $35 = $647.50
- Tips split by how each is marked:
  - Card $123.45 (Deanna $33.45, Nancy $40, Miriam $50)
  - Clover $30 (Hiba)
  - Cash $235 (Alejandra $30, Nawres $100, Jayla $25, Brigette $40, Abigail $40), already received in hand, shown separately
- Total to pay: $647.50 + $123.45 + $30 = $800.95
- Saved to Files as a downloadable PDF, checked visually before sharing

## Technical details
- INSERT spa_appointments: user_id 865b360b…, staff_id 85fae30e… (Teresa), service d3b11797… (Signature 60), 2026-11-21 13:30, 60 min, Spa Room 5 (a685cf00…, free 1:20–3:00), price/amount_paid 155, payment_method cash, status completed, created_via admin_booking, reminder timestamps set so nothing sends, staff note "Last-minute add-on for Tyler's group, added at owner's request".
- UPDATE spa_appointments SET status='completed', completed_at=now() for the two Nov 27 rows (staff 85fae30e…, 16:30 and 17:45), and verify afterwards.
- PDF built with reportlab into /mnt/documents/Teresa_Tyler_Pay_Log_Nov16-29_2026.pdf, then rendered to images for QA.
