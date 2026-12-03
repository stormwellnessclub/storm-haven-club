# Teresa: mark 2 appointments complete + Nov 16–29 pay log

## 1. Mark completed (no messages, no charges)
- Fri Nov 27, 4:30 PM: Taylor Shipp, Storm Signature Massage 60
- Fri Nov 27, 5:45 PM: Torrie Taylor, Storm Signature Massage 60
Status changes to completed with today's completion time. Payments ($120 each, card) and tips ($0) stay as they are. No email or text goes out.

## 2. Pay log PDF for Teresa, Nov 16–29
- 16 completed appointments (date, time, client, service, minutes), 17.5 hours × $35 = $612.50
- Tips split by how each is marked:
  - Card $123.45 (Deanna $33.45, Nancy $40, Miriam $50)
  - Clover $30 (Hiba)
  - Cash $235 (Alejandra $30, Nawres $100, Jayla $25, Brigette $40, Abigail $40), already received in hand, shown separately
- Total to pay: $612.50 + $123.45 + $30 = $765.95
- Arleacia's 1:30 add-on on Nov 21 stays on hold (not in this log)
- Saved to Files as a downloadable PDF, checked visually before sharing

## Technical details
- UPDATE spa_appointments SET status='completed', completed_at=now() for the two Nov 27 rows (staff 85fae30e…, 16:30 and 17:45), and verify afterwards.
- PDF built with reportlab into /mnt/documents/Teresa_Tyler_Pay_Log_Nov16-29_2026.pdf, then rendered to images for QA.
