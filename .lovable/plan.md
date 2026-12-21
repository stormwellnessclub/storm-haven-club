# Bea M pay log: November 30 – December 13, 2026

## Answer to your question

Yes, marking a no-show is the better way. Checking someone in when they did not come makes the class look attended, and that is exactly what confuses payroll. A no-show keeps the credit taken, frees nothing back to the client, and shows clearly on the roster and in the pay log as "booked, did not come".

What I found: the No show button already exists, but only in two places: the full class roster page (opened from Admin or from Front Desk with "View roster") and the Class Studio panel. The quick class list on the main Front Desk screen and the kiosk only has "Check In", which is why your team never sees it. It has never been used: there are zero no-show records for classes, ever.

## Bea's pay for November 30 – December 13, 2026

Bea had 16 classes on the schedule. With your rules, plus December 1 as you decided, 10 classes are payable.

| Date | Time | Class | Attended |
|---|---|---|---|
| Tue, Dec 1 | 6:00 PM | Reformer Sculpt | 0 (booked client did not show; paid per owner) |
| Wed, Dec 2 | 9:30 AM | Reformer Sculpt – All Levels | 1 |
| Wed, Dec 2 | 11:30 AM | Reformer Sculpt – Adv/Int (Heated) | 1 |
| Fri, Dec 4 | 11:00 AM | Signature Flow Pilates – All Levels | 2 |
| Sat, Dec 5 | 2:00 PM | Reformer Sculpt – Adv/Int (Heated) | 1 |
| Tue, Dec 8 | 7:00 PM | Signature Flow Pilates – All Levels | 2 |
| Wed, Dec 9 | 10:30 AM | Reformer Sculpt – Adv/Int (Heated) | 1 |
| Fri, Dec 11 | 11:00 AM | Reformer Sculpt – All Levels | 3 |
| Sun, Dec 13 | 11:00 AM | Reformer Sculpt – Adv/Int (Heated) | 1 (a second booked client did not come) |
| Sun, Dec 13 | 12:00 PM | Signature Flow Pilates – All Levels | 1 |

Total: 10 classes x $45.00 = $450.00 before deductions.

Not payable: empty, nobody booked
- Tue, Dec 1, 7:00 PM, Signature Flow Pilates – All Levels
- Wed, Dec 2, 10:30 AM, Mat Pilates
- Wed, Dec 9, 11:30 AM, Reformer Sculpt – All Levels

Cancelled classes: excluded
- Sun, Dec 6, 11:00 AM and 12:00 PM (two cancelled bookings each)
- Wed, Dec 9, 9:30 AM (one cancelled booking)

No admin holds were recorded on Bea's classes this period.

## Rule I need you to confirm

Your saved rule says no-shows do not make a class payable. December 1 goes the other way. I will treat December 1 as your decision for this log. Going forward I suggest: a class counts for the instructor when at least one real person attended OR was marked no-show (their credit was taken, and the instructor showed up). Empty classes, admin holds and classes emptied by cancellations still do not count. If you approve the plan I will save this as the rule; if you want December 1 to stay a one-time exception, say so and I will keep the old rule.

## What I will make once you approve

1. A one-page pay log for Bea, in the same layout as her October 19 – November 1 log: payable classes with attendance and pay, the not-payable list, the cancelled list, and the basis note. It will say it is a payroll calculation, not confirmation of payment.
2. A separate internal copy (spreadsheet) listing all 16 classes with booked, checked-in, cancelled and hold counts, kept for your records only.
3. Both saved to your Files and added with Bea's other pay logs.

4. I will mark the December 1 6:00 PM booking and the extra December 13 11:00 AM booking as no-show, so the records match what happened. Their credits stay taken; no message goes to the clients.

No payment will be marked as made.

## No-show button for the front desk

1. Add a "No show" button next to "Check In" on the quick class list on the Front Desk screen and the kiosk, with an Undo. It keeps the credit or pass taken and sends nothing to the client.
2. Show a "No show" label on that list once marked, the same as the full roster.
3. After a class ends, show a small "2 not marked" reminder on that class so staff mark each person as checked in or no-show. No automatic marking.
4. Pay logs will then show attended and no-show counts separately for each class.

## Technical details

- Source: `class_sessions` for instructor Bea M (`8a13a628-…`) joined to `class_bookings`, dates 2026-11-30 to 2026-12-13.
- Payable = session not cancelled and at least one booking with `checked_in_at` set, status confirmed/completed, `is_admin_hold` false.
- Dec 1 (`eb5442c7-…`) paid by owner decision; its booking and the unattended Dec 13 11:00 booking are set to `no_show` with `checked_in_at` null in build mode.
- No-show on the quick list: new PIN-checked security-definer function (same pattern as `kiosk_class_roster` / the kiosk check-in), returning status in the roster; `KioskClassRoster.tsx` gets the button, label and undo. The existing in-app pay calculation (`refresh_instructor_pay_period`) already pays a class with any non-cancelled, non-hold booking, so it needs no change if the suggested rule is approved; a test will cover the rule.
- Files: `/mnt/documents/Bea_M_Pay_Log_2026-11-30_to_2026-12-13.pdf` and a matching internal CSV, built with reportlab and visually checked.
