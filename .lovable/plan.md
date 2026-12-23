# Klaudia's removed hours, an undo for deletions, and Edit that works in place

## What I found
- Klaudia now has no Friday or Saturday hours saved for December or January. Both were there earlier this month and are gone. The Friday hours you describe (December 31 to January 31) are not saved either.
- The system kept no copy of deleted hours, so the exact times cannot be read back. Her booked sessions show what they covered: Fridays at 8, 9, 10 and 11 AM, Saturdays at 9, 10 and 11 AM. Earlier notes say they ran through January 5.
- Sessions already booked (9 on Saturday December 26, 3 on Saturday January 2) are untouched. Her Friday December 25 day off is still in place.
- The trash button removes hours at once, with no confirmation and no record.
- The earlier Edit change is on the live site, and it still relies on jumping to a form at the top of the panel. I could not confirm why that fails on your phone, so the plan removes the jump entirely.

## 1. Put Klaudia's hours back
- Friday 8:00 AM to 12:00 PM and Saturday 9:00 AM to 12:00 PM, visible to clients, from today through January 5 (the dates they had before).
- If the times or end date should be different, tell me when you review this plan, or change them yourself with the new Edit once it is in.
- Nobody is contacted and no booked session changes.

## 2. Undo for deleted hours and time off
- Tapping the trash button asks "Remove these hours?" first, showing the day and times.
- After removing, a message stays on screen for several seconds with an **Undo** button that puts the hours straight back.
- A **Recently removed** list at the bottom of the Availability and Time off tabs shows what was removed, when and by whom, each with a **Restore** button. Items stay for 30 days.
- Every removal and every edit is recorded from now on, so earlier times can always be looked up, even when someone edits rather than deletes.

## 3. Edit happens in the row you tap
- Tapping **Edit** turns that row itself into the editable fields (day, start, end, dates, label, public or internal) with **Save** and **Cancel** right there. No jumping to another part of the screen.
- Same change on the Time off tab.
- The "Add" form at the top stays for adding new hours only.
- If saving fails, the reason shows next to the row instead of disappearing.

## Checks before I report done
- On a phone-sized and a desktop screen: edit a row in place and save, remove a row, undo it, and restore one from Recently removed, using test hours on a test trainer that I remove afterwards.
- Confirm Klaudia's Friday and Saturday hours appear in the client request screen for December 26 and January 2.

## Technical details
- New table `pt_trainer_schedule_history` (source table, row id, instructor, action update/delete, full prior row as JSON, actor, time, restored_at); staff-only RLS matching the availability policies; no anon access.
- AFTER UPDATE/DELETE triggers on `pt_trainer_availability` and `pt_trainer_overrides` write the prior row.
- `pt_restore_trainer_schedule_row(history_id)` security-definer RPC with the same staff role check; re-inserts the saved row with its original id, marks the history entry restored, refuses a second restore.
- `PersonalTrainingTrainers.tsx`: inline row editors for both tabs (remove the scroll/focus effect), confirm before delete, sonner toast with Undo action (long duration), Recently removed list from the history table.
- PGlite tests for the trigger and restore rule (delete then restore returns the same row; double restore refused; non-staff refused).
- Insert two `pt_trainer_availability` rows for instructor f8f47f6d-2657-4a73-9539-735812041f12: weekday 5 08:00–12:00 and weekday 6 09:00–12:00, effective today to 2027-01-05, is_public true. Verify with both client time generators (single-trainer and all-trainer).
