# Trainer schedule: undo, tidy lists, and re-adding previous hours

## Where things stand
- Klaudia's hours are back, saved by you a few minutes ago: Saturday 9 AM to 12 PM on December 26 and weekly January 2 to February 6; Friday 9 AM to 12 PM on January 1 and 8 AM to 12 PM weekly January 8 to February 12; Wednesday 8 AM to 12 PM weekly from January 6 to February 10; Mondays extended into February. I will not add or change any of her hours.
- Edit is working for you now (your changes saved), so I am leaving it as it is.
- Still missing: the trash button removes hours at once, with no confirmation and no record, so a mistake cannot be undone.

## What I will add
- Tapping the trash button asks "Remove these hours?" first, showing the day and times.
- After removing, a message stays on screen for several seconds with an **Undo** button that puts the hours straight back.
- Removed hours are listed with when and by whom, each with a **Restore** button (in the Previous hours section described below).
- Every removal and every edit is recorded from now on, so earlier times can always be looked up.

## Tidy lists, with previous hours kept for re-adding
- **Hours that have ended** (their end date has passed) and **time off that has passed** leave the main list automatically. Nothing is deleted.
- They appear in a **Previous hours** section underneath, closed by default, grouped by day with their times and dates. Removed hours appear there too, marked as removed.
- Each one has an **Add again** button: it fills the add form with the same day, times and public/internal setting, and you only choose the new dates. Removed ones also keep their **Restore** button to bring back the exact original.
- **Waitlist requests whose date has passed**, and waitlist-only times you marked for a day that has passed, move out of the main waitlist list into a closed **Past requests** section, on both the desktop and phone staff screens. Nothing is deleted and no client is contacted.

## Checks before I report done
- On a phone-sized and a desktop screen: remove test hours, undo them, restore one, use Add again on ended hours, and confirm ended hours and past waitlist requests sit only in their past sections, using a test trainer I remove afterwards. No real trainer's hours are touched and nobody is contacted.

## Technical details
- New table `pt_trainer_schedule_history` (source table, row id, instructor, action update/delete, full prior row as JSON, actor, time, restored_at); staff-only RLS matching the availability policies; no anon access.
- AFTER UPDATE/DELETE triggers on `pt_trainer_availability` and `pt_trainer_overrides` write the prior row.
- `pt_restore_trainer_schedule_row(history_id)` security-definer RPC with the same staff role check; re-inserts the saved row with its original id, marks the entry restored, refuses a second restore.
- `PersonalTrainingTrainers.tsx`: confirm before delete on both tabs, sonner toast with Undo action; split rows into current vs ended (effective_end before today in America/Detroit; overrides by date/end_date); collapsible Previous hours merging ended rows with deleted history rows; Add again prefills the add form.
- `PTWaitlistPanel.tsx` and the shared `buildWaitlistSlots`/`PTSlotCard` views (desktop PTRequests/PTSchedule and phone PTMRequests): rows with preferred_date before today move to a collapsed Past requests group; same date split for `pt_trainer_waitlist_slots` markers. Display only; no status changes.
- PGlite tests: delete then restore returns the same row; double restore refused; non-staff refused.
