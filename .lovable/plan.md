# Make staff duties available without fixed shift hours

## Goal
Staff must be able to see and complete the duties already supplied, even when employees work different shifts. Fixed opening and closing hours must not be a prerequisite.

## Confirmed current state
- All 165 duty templates are saved and active.
- No daily operations checklists have been created.
- Both timetable records have no hours or round deadlines.
- The checklist creation function refuses to proceed without a timetable, and the staff page disables its Start button in that case.
- Reception already has a Duties & Operations entry and the Front Desk page has its own task-list screen.

## Changes
1. Make today's shared checklists appear automatically when staff open Duties & Operations. No Start checklist button or fixed-hours setup is required. Opening this page does not clock anyone in or change payroll.
2. Preserve the six departments, separate area checklists, separate opening and closing responsibilities, and five independent recurring rounds for each daily checklist. Use the existing duties unchanged, rather than replacing or rewriting them.
3. Keep individual staff initials, automatic completion timestamps, pending work, issues, inspection history and handoff. Overlapping employees work on the same checklist without resetting each other's progress.
4. Do not invent shift hours or round deadlines. Untimed duties show their actual completion/attention state without a false overdue warning. Unfinished duties from earlier Detroit dates remain available in handoff. Optional management-set deadlines can still be used where provided.
5. Keep appointment preparation, therapist and between-appointment duties separate and tied to the actual appointment times. Confirm these remain available without shift-hour configuration; do not alter appointments.
6. Update the Reception summary and both Front Desk and admin checklist views to remove the hours-required dead end and show the available work. Preserve the separate-tab entry points.

## Technical details
- Add an explicit untimed/timing-configured marker rather than dropping existing required timestamp constraints. Retain existing timestamp fields for compatibility; internal Detroit day boundaries used for untimed records are not staff deadlines or claimed shift hours.
- Adjust the authorized checklist creation function to support unconfigured timetables. Preserve unique daily checklist creation and use concurrency-safe initialization so simultaneous staff visits cannot duplicate rounds or tasks.
- Automatically initialize today's selected checklist from the task page, then load it through the existing operations data flow. Viewing a past date must not silently create historical checklists.
- Apply untimed semantics consistently to round ordering, status, task warnings, handoff, summaries, appointment synchronization and management reporting. Keep timed appointment responsibilities genuinely timed.
- Keep the existing staff access checks and completion rules; do not broaden access or change payroll.
- No polling schedules, messages, payments or publication are part of this work.

## Verification
- With both timetables empty, staff can open today's list and immediately see and complete their saved duties.
- Reopening the page and simultaneous visits preserve one checklist and existing progress.
- Check every recurring duty appears independently in all five rounds, with opening/closing duties separate.
- Check initials are required and completion/inspection history survives refresh and another staff member's visit.
- Untimed work never becomes overdue because of invented hours; previous-day unfinished work remains in handoff.
- Timed appointment duties keep their real deadlines, and appointments/payroll remain unchanged.
- Exercise Reception, Front Desk and admin views in the running app, and run focused tests for initialization, timing and preservation rules.

## Choice made
Because the startup question was skipped, this plan uses automatic visibility on opening today's task page, not a Start requirement. No app code or database data has been changed during planning.
