# Correct class counts while keeping cancelled attendees visible

## What will change
Keep every cancelled attendee on the class list with their cancellation label. Exclude cancelled attendees from the displayed remaining class total and remaining-seat calculations. Seven people remaining will show seven, even when an eighth, cancelled name is still visible.

## Confirmed cause
The shared class roster page uses the total number of saved attendee rows for its header, Roster tab and some remaining-seat displays. Those rows intentionally include cancelled attendees. The page already calculates a separate active count excluding cancelled and no-show rows, but these displays do not use it.

The December 31, 11 AM Mat Sculpt class currently has ten saved attendee rows: nine remaining bookings and one cancellation. Its saved enrollment is nine, so the displayed ten is not evidence of a tenth occupied seat.

## Implementation
1. Use the existing active-seat definition consistently for the capacity header, capacity editing, Roster tab and remaining-seat controls. Preserve the current no-show and held-seat rules.
2. Keep the complete list, including cancelled attendees and their cancellation details. Do not delete, hide or rewrite any bookings.
3. Check the shared Admin, Front Desk and kiosk roster displays, plus the Class Studio summary, for the same mismatch; change only affected counts.
4. Add small tests proving seven remaining attendees plus one cancelled attendee shows seven occupied seats while retaining all eight names, and that cancellation frees a seat without altering existing no-show or hold behavior.
5. Verify the real Front Desk page and Admin display against saved bookings, including the December 31 class, and confirm the result after reload.

## Technical scope
Presentation and shared count helpers only. No changes to cancellation refunds, credits, instructor pay, booking permissions or stored enrollment rules. Use the existing class attendance tests where appropriate.

## Boundaries
Do not promote Katherine: the owner has already added her. No charges, messages, schedules or publication. Do not complete or cancel real bookings during verification.
