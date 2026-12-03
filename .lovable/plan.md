# Add one more massage under Tyler Lacy, Sat Nov 21

## What happens
- Add a 60-minute Storm Signature Massage on **Saturday, Nov 21, 2026, 1:30–2:30 PM** with **Arleacia Parker**, booked under Tyler Lacy's account.
- Mark it **paid in cash**, $155, the same as his other Nov 21 massages, and mark it completed, like the others from that day.
- **No text and no email** goes to Tyler or anyone else. No card is charged.
- Nothing else changes.

## Technical details
- Insert one `spa_appointments` row: user_id `865b360b-84a9-412d-b858-4bd58c8831c3`, staff_id `349b3c7a-e4ba-4c65-aefa-69bc6d407f0e`, service_id `d3b11797-6c15-4f09-ab20-5a5fe0a5a1da` ("Storm Signature Massage — 60"), date 2026-11-21, time 13:30, duration 60, room Spa Room 3 (`e51d9708-...`, free after 1:20 PM), service_price/amount_paid 155, payment_method cash, status completed, created_via admin_booking, plus a staff note saying it was added at the owner's request.
- Insert directly with SQL so no confirmation function runs. Set reminder_24h_sent_at and reminder_2h_sent_at to stop any reminder job from picking it up.
- Afterwards, check the row and confirm Arleacia's schedule has no overlaps.
