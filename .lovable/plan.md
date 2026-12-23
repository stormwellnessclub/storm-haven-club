# Undo for deleted trainer hours and time off

## Where things stand
- Klaudia's hours are back, saved by you a few minutes ago: Saturday 9 AM to 12 PM on December 26 and weekly January 2 to February 6; Friday 9 AM to 12 PM on January 1 and 8 AM to 12 PM weekly January 8 to February 12; Wednesday 8 AM to 12 PM weekly from January 6 to February 10; Mondays extended into February. I will not add or change any of her hours.
- Edit is working for you now (your changes saved), so I am leaving it as it is.
- Still missing: the trash button removes hours at once, with no confirmation and no record, so a mistake cannot be undone.

## What I will add
- Tapping the trash button asks "Remove these hours?" first, showing the day and times.
- After removing, a message stays on screen for several seconds with an **Undo** button that puts the hours straight back.
- A **Recently removed** list at the bottom of the Availability and Time off tabs shows what was removed, when and by whom, each with a **Restore** button. Items stay for 30 days.
- Every removal and every edit is recorded from now on, so earlier times can always be looked up.

## Checks before I report done
- On a phone-sized and a desktop screen: remove test hours, undo them, and restore one from Recently removed, using a test trainer I remove afterwards. No real trainer's hours are touched and nobody is contacted.

## Technical details
- New table `pt_trainer_schedule_history` (source table, row id, instructor, action update/delete, full prior row as JSON, actor, time, restored_at); staff-only RLS matching the availability policies; no anon access.
- AFTER UPDATE/DELETE triggers on `pt_trainer_availability` and `pt_trainer_overrides` write the prior row.
- `pt_restore_trainer_schedule_row(history_id)` security-definer RPC with the same staff role check; re-inserts the saved row with its original id, marks the entry restored, refuses a second restore.
- `PersonalTrainingTrainers.tsx`: confirm before delete on both tabs, sonner toast with Undo action, Recently removed list.
- PGlite tests: delete then restore returns the same row; double restore refused; non-staff refused.
