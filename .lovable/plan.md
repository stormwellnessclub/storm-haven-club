# Record Teresa's cash tips (Nov 16–29)

Put the owner's cash tip list into the tip box on Teresa's spa appointments, so payroll and the massage schedule both show them.

| Client | Date | Cash tip | Today |
|---|---|---|---|
| Alejandra Vazquez | Sat Nov 21, 3:00 PM | $30 | Only in notes |
| Nawres Alghazaly | Mon Nov 23, 2:00 PM | $100 | Only in notes |
| Jayla Toran | Thu Nov 26, 10:45 AM | $25 | Not recorded; appointment not marked completed |
| Brigette Barbas | Fri Nov 27, 10:00 AM | $40 | Already recorded, no change |
| Abigail Barbas | Fri Nov 27, 11:15 AM | $40 | Already recorded, no change |

Steps
1. Set the tip to $30 cash for Alejandra and $100 cash for Nawres. Existing notes stay as they are.
2. Set the tip to $25 cash for Jayla and mark her Nov 26 appointment completed.
3. Leave Brigette, Abigail, Tyler's appointments and everything else unchanged. Charge no one and send nothing.

Technical details
- `spa_appointments`: set `tip_amount` and `tip_payment_method = 'cash'` for the three rows above. For Jayla, also set `status = 'completed'` and `completed_at` (the appointment time, Detroit).
