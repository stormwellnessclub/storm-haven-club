# Klaudia off Tuesday, December 8 — move her clients to Storm

## What's booked
Klaudia has 2 PT sessions that Tuesday (no other trainer is booked):
- 4:30 PM, 60 min, semi-private — Latife Alsayed
- 6:30 PM, 60 min, semi-private — Danya Saleh

Storm has nothing booked that day, so both times are open for him.

## Steps
1. Mark Klaudia off for Tuesday, December 8 only, so no one can book her that day. Her regular schedule stays the same for other days.
2. Move both sessions to Storm at the same times (4:30 and 6:30). Package, payment and session type stay the same.
3. Keep Storm's Tuesday hours hidden from clients that day, so nobody else can book him online. Staff can still see both sessions.
4. No texts or emails go to Latife or Danya. Tell me if you want them told about the trainer change.

## Technical details
- Add a one-day unavailable override for Klaudia in pt_trainer_overrides for 2026-12-08 (America/Detroit).
- Update instructor_id on appointments d9f6c571… and f55277d8… to Storm, add a reschedule_note, and set the availability override reason so the hidden-schedule check allows it. Notification triggers are suppressed.
- Add or keep a hidden/client-invisible override for Storm on 2026-12-08 so client request times don't show him that day.
