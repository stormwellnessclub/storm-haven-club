# Delete paused cycling classes

## What I found
- There are 37 cycling ("Cycle") class time slots: **34 paused** and 3 active. The 3 active ones stay.
- 29 paused slots never ran a class. Deleting them removes nothing else.
- 5 paused slots ran a class once in November (Nov 5, 17, 18 and 19). The Nov 5 6 PM class had 12 bookings. None of them have future classes.
- Deleting a slot directly would also wipe out its past classes, bookings and reviews, so those 5 past classes will be kept as history first.

## Fix
1. Keep the 5 past November cycling classes and their 12 bookings by detaching them from the paused slots. They stay in reports, payroll and member history.
2. Delete all 34 paused cycling time slots.
3. Check that only the 3 active cycling slots are left, that the 5 past classes and 12 bookings still exist, and that the schedule still shows the active cycling classes.
4. Pilates and Reformer classes are not touched. Nobody is contacted.

## Technical details
- `UPDATE class_sessions SET schedule_id = NULL` for sessions whose schedule is a paused 'Cycle' schedule (5 rows), then `DELETE FROM class_schedules` where class type name = 'Cycle' and is_active = false (34 rows).
- Before deleting, check that the session generator and admin lists handle sessions with no schedule_id. If they don't, keep those 5 slots and delete the other 29.
