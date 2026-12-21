# Bea M pay log: November 30 – December 13, 2026

## What I found in the class records

Bea had 16 classes on the schedule this period. Using your rules (admin holds, empty classes and classes left empty by cancellations do not count), 9 classes are payable.

Payable classes at $45.00 each

| Date | Time | Class | Attended |
|---|---|---|---|
| Wed, Dec 2 | 9:30 AM | Reformer Sculpt – All Levels | 1 |
| Wed, Dec 2 | 11:30 AM | Reformer Sculpt – Adv/Int (Heated) | 1 |
| Fri, Dec 4 | 11:00 AM | Signature Flow Pilates – All Levels | 2 |
| Sat, Dec 5 | 2:00 PM | Reformer Sculpt – Adv/Int (Heated) | 1 |
| Tue, Dec 8 | 7:00 PM | Signature Flow Pilates – All Levels | 2 |
| Wed, Dec 9 | 10:30 AM | Reformer Sculpt – Adv/Int (Heated) | 1 |
| Fri, Dec 11 | 11:00 AM | Reformer Sculpt – All Levels | 3 |
| Sun, Dec 13 | 11:00 AM | Reformer Sculpt – Adv/Int (Heated) | 1 |
| Sun, Dec 13 | 12:00 PM | Signature Flow Pilates – All Levels | 1 |

Total: 9 classes x $45.00 = $405.00 before deductions.

Not payable: nobody attended
- Tue, Dec 1, 6:00 PM, Reformer Sculpt: one person was booked but never checked in (see the open point below)
- Tue, Dec 1, 7:00 PM, Signature Flow Pilates – All Levels: empty
- Wed, Dec 2, 10:30 AM, Mat Pilates: empty
- Wed, Dec 9, 11:30 AM, Reformer Sculpt – All Levels: empty

Cancelled classes: excluded
- Sun, Dec 6, 11:00 AM and 12:00 PM (two cancelled bookings each)
- Wed, Dec 9, 9:30 AM (one cancelled booking)

No admin holds were recorded on Bea's classes this period.

## Open point

Tuesday, December 1 at 6:00 PM has one booking that was never checked in and never marked as a no-show. Following the same basis as Bea's earlier logs (only checked-in or completed attendance counts), I will leave it out. If that person did attend, tell me and the total becomes 10 classes, $450.00.

## What I will make once you approve

1. A one-page pay log for Bea, in the same layout as her October 19 – November 1 log: payable classes with attendance and pay, the not-payable list, the cancelled list, and the basis note. It will say it is a payroll calculation, not confirmation of payment.
2. A separate internal copy (spreadsheet) listing all 16 classes with booked, checked-in, cancelled and hold counts, kept for your records only.
3. Both saved to your Files and added with Bea's other pay logs.

Nothing in the class records will be changed, and no payment will be marked as made.

## Technical details

- Source: `class_sessions` for instructor Bea M (`8a13a628-…`) joined to `class_bookings`, dates 2026-11-30 to 2026-12-13.
- Payable = session not cancelled and at least one booking with `checked_in_at` set, status confirmed/completed, `is_admin_hold` false.
- Files: `/mnt/documents/Bea_M_Pay_Log_2026-11-30_to_2026-12-13.pdf` and a matching internal CSV, built with reportlab and visually checked.
