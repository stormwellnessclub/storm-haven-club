# Clear Front Desk and task-list access

## Goal
Make both entry points obvious and open each in a separate tab: the Daily Operations banner on Reception and Front Desk Mode in admin. Keep all existing duties, records, permissions and sign-in behaviour.

## Changes
1. Make the Reception task-list banner more prominent, with the title “Duties & Operations,” a short description of opening/closing checklists and facility rounds, and an explicit “Open task list” action. Show that it opens in a new tab. Preserve existing progress and issue information when a checklist exists.
2. Make the admin entry easier to identify as “Open Front Desk Portal,” with a clear new-tab indicator. Retain the existing separate Front Desk sign-in scope and keep admin open.
3. Make the unconfigured checklist state clear. Opening and closing timetable hours are currently blank, and the task board disables starting a checklist until they are saved. Show this explanation directly on the Reception banner and provide a setup link for authorised management to the existing admin operations screen. Do not invent shift hours, start shifts automatically or bypass the existing requirement.
4. Keep the existing Duties & Operations tab visible in the Front Desk Portal. Do not make every portal tab open a separate tab; the requested behaviour applies to the two entry points above.

## Technical details
- Update `src/components/operations/OperationsSummary.tsx` for the clearer banner and a real link with `target="_blank"` and `rel="noopener noreferrer"`.
- Update the Front Desk entry in `src/components/admin/AdminSidebar.tsx`. It already opens `/frontdesk?scope=frontdesk` in a separate tab; preserve that destination and scope while improving its label and presentation.
- Use the existing operations timetable and permission results for setup information. Do not change stored data, database functions, payroll, task completion rules or account access.

## Verification
- Check Reception and admin at desktop and narrow widths.
- Click each entry and confirm a new tab opens to the correct screen while the original stays open.
- Verify the missing-hours message and management-only setup link without saving live hours or creating test duties.
- Confirm existing checklist progress still displays and the latest build check reports no errors.
- If a staff-enabled preview session is unavailable, distinguish simulated presentation checks from live staff checks and report that limitation.

## Not included
Setting opening or closing hours requires the owner's actual schedule. This change will not set them or enable starting checklists without them.
