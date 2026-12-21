# Jennie R pay log: all classes taught to date

## What I found in the class records

Jennie's first class on the schedule was November 5, 2026. Using the same rules as Bea (a class counts when at least one real person attended or was a no-show; empty classes, admin holds and classes emptied by cancellations do not count), 2 classes are payable so far.

Payable classes

| Date | Time | Class | Attended |
|---|---|---|---|
| Thu, Nov 5 | 6:00 PM | Cycle | 8 (4 other bookings were cancelled and not counted) |
| Tue, Dec 8 | 9:00 AM | Cycle | 2 |

Not payable: nobody booked
- Tue, Nov 17, 9:30 AM
- Wed, Nov 18, 10:15 AM
- Thu, Dec 10, 8:00 AM
- Fri, Dec 11, 5:00 PM

Not payable: emptied by a cancellation
- Fri, Dec 18, 8:00 AM (the one booking was cancelled)

Cancelled classes: excluded
- Nov 18, 9:00 AM; Nov 19, 7:00 AM; Dec 7, 8:00 AM; Dec 8, 10:30 AM; Dec 14, 9:00 AM; Dec 15, 9:00 AM; Dec 16, 5:30 PM and 6:45 PM (10 bookings cancelled with the class); Dec 17, 8:30 AM

Not yet taught: Mon, Dec 21, 5:30 PM (today, no bookings yet). It is left off the log.

No no-shows are recorded. The cancelled December 16, 6:45 PM class has 10 cancelled admin holds; none count toward pay.

## Confirmed pay

The owner confirmed $45 per class. Two payable classes × $45 = **$90.00 before deductions**. The log covers all classes taught to date, November 5–December 20, 2026, rather than only Bea’s November 30–December 13 period.

## What I will make once you approve

1. A one-page pay log for Jennie in the same layout as Bea's: payable classes with attendance and pay ($45 each, $90 total), the not-payable list, the cancelled list and the basis note. It will say it is a payroll calculation, not confirmation of payment.
2. A separate internal copy (spreadsheet) listing every class with attended, no-show, cancelled and hold counts.
3. Both saved to your Files in a "Jennie pay logs" group.
4. Save her rate so future logs use it.

Nothing in the class records will be changed, and no payment will be marked as made.

## Technical details

- Source: `class_sessions` for instructor Jennie R (`fb281fcd-…`) joined to `class_bookings`, all dates through 2026-12-21.
- Payable = session not cancelled and at least one non-hold booking with status completed or no_show.
- Files: `/mnt/documents/Jennie_R_Pay_Log_2026-11-05_to_2026-12-20.pdf` and a matching internal CSV, built with reportlab and visually checked. Rate saved to memory and `instructors.default_per_class_rate`.
