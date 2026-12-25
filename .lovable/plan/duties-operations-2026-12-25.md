# Duties & Operations

## Goal
Add a permanent Duties & Operations tab inside the existing Front Desk Portal, using the supplied mockup as the visual reference. Keep reception, bookings, payments and existing staff tools available. Store all operational records permanently in Lovable Cloud, synchronized across devices.

## Confirmed starting point
- The Front Desk shell has existing protected navigation and Reception/My Shift screens. Add the new tab within that shell, not a separate portal or website.
- The shell currently derives its shift badge from the signed-in account and browser session storage. That badge must not become the official operational shift or completion record.
- Lovable Cloud already contains staff schedules (`staff_shifts`), actual clock records (`staff_shift_clocks`) and staff PIN records (`staff_pins`). Reuse appropriate staff/scheduling references without changing payroll or the existing sign-in flow.
- The latest brief explicitly replaces automatic shared-account attribution with required initials on each task.

## 1. Daily structure and navigation
- Opening and closing shifts have separate shared operational checklists; overlapping employees contribute to the same shift while keeping their own task initials.
- Within the selected shift, provide Opening, Facility rounds and Closing views as shown in the mockup. Opening/closing duties are separate from the five recurring rounds, not substitutes for them.
- Show Round 1–Round 5 across the top, with support for additional rounds when needed. Every recurring responsibility appears in every round, with independent records.
- Include Begin Round and server-recorded actual start/completion times. A round with outstanding tasks or unresolved Needs Attention items is not reported as fully complete.
- Management configures shift boundaries, round due times and opening/closing deadlines in Michigan time. Suggest intervals within the requested 1–2-hour range, adjusted to shift length; show the actual timetable before saving it. Never silently assume universal shift hours.
- Add a compact Reception summary: current round, next due time, overdue rounds, outstanding tasks, completion percentage and reported issues, linking directly to the relevant checklist.

## 2. Department and area checklists
Use six clickable department cards. Each shows completed/required tasks, percentage, pending count and outstanding issues for the selected shift/round. Open one department at a time with collapsible smaller areas and large task checkboxes.

### Front Desk & Lobby
Separate areas for reception, entrance and lobby. Seed individual responsibilities for uniform, desk cleanliness, personal belongings, supplies, entrance mats, salt, dirt, lobby floors, furniture, abandoned bottles and garbage.

### Gym & Studios
Separate gym floor/equipment, reformer studio, mat studio and Gym Restrooms 1 and 2. Individual tasks for weights, attachments, mats, equipment cleanliness, machine hair removal, wipe dispensers, wipe replenishment, thorough vacuuming, underneath machines, mirrors and abandoned belongings. Separate reformer studio vacuuming, underneath every reformer, mat studio vacuuming, equipment organization and studio reset tasks.

### Wet Spa & Locker Rooms
Separate amenities, Wet Spa Restrooms 1 and 2, Black Locker Room, White Locker Room and Green Locker Room. Separate cleanliness, showers, hair removal, shower products, toothbrushes, loofahs, clean towels, hydration station, snacks and garbage. Each locker room has its own sink, shower and mirror responsibilities.

### Storm Café & Kitchen
Separate kitchen, coffee/juice bar, drink fridge and seating areas. Individual tasks for counters, dishes, sink, coffee machine, syrup spills, blenders, smoothie bags, protein replenishment, juice bar cleanliness, cups, lids, straws, utensils, napkins, fridge cleaning, fridge restocking, fridge organization, tables, chairs, floors and garbage.

### Laundry & Towels
Individual towel collection, washer status, dryer status, laundry transfer, folding and towel replenishment tasks.

### Spa Aella & Therapists
Separate Spa Aella Restrooms 1 and 2 and treatment-room/therapist areas. Add an appointment-based view alongside recurring facility duties: preparation, therapist responsibilities, between-appointment cleaning and closing. Link these records to existing spa appointments without changing appointment status, payment, intake or payroll. Management supplies/edits the exact service-specific duties; do not invent treatment protocols or treat the mockup's example counts as final.

### Six independent restroom checklists
For each of the two Spa Aella, two gym-area and two wet-spa restrooms, create separate tasks for toilets, toilet seats, sinks, counters, mirrors, toilet paper, backup toilet paper, tissues, soap, lotion, floors and garbage. Never use one checkbox for both restrooms.

Management can add and edit individual duties, assigned area and frequency. Seed all listed recurring duties in all five rounds; future frequency changes apply to future checklist instances only. Keep any additional opening/closing-only duties editable without inventing facility procedures.

## 3. Task initials, outcomes and history
Every task row shows its checkbox/status, required initials, automatic completion time and Report issue action.
- Require initials to be entered or selected for that specific task before completion saves. Do not silently fill every task from a round-wide employee selector.
- Resolve selected staff against the existing staff roster where possible, with a clear disambiguation for duplicate initials; retain the exact recorded initials and name snapshot.
- Store the authorized shared account that submitted the record separately from the staff initials recorded against the task.
- Initials are an employee's recorded claim, not proof of individual authentication. They never grant roles, management access or private employee information. Do not reintroduce mandatory personal sign-in/PIN switching merely to check off duties.
- Outcomes: Pending, Completed, Needs Attention. Needs Attention requires an explanation and remains visible until addressed.
- Employees physically inspect and correct deficiencies before completing inspection/restocking responsibilities. Include cleaning whenever needed and thorough vacuuming in every recurring round.
- No Complete All or department-wide sign-off. Employees cannot manually set timestamps.
- Corrections, reopening and redo completion add history rather than overwriting original completion records. Prevent simultaneous submissions from silently erasing another person's work.

## 4. Due work, handoff and synchronization
- Green completed; amber in progress/needs attention; red overdue incomplete; neutral upcoming. Always pair colors with text.
- Base overdue indicators on configured due times and authoritative time, not employee-editable timestamps.
- Show dashboard reminders while the portal is open. This request does not authorize new automated texts/emails or production test messages.
- Preserve unfinished responsibilities when a round ends, staff signs out or the shift changes. Show them in handoff with their original shift/round and issue history; do not copy them into later rounds as already completed.
- Never block reception, booking tools or clock-out because tasks remain incomplete.
- Persist shared shifts, round instances and tasks in Lovable Cloud; update other authorized open devices without requiring a reload. Do not use browser storage as the official record.

## 5. Private management oversight
Provide an authorized-management-only operations view for:
- Employee initials/activity and individual task history.
- Completed, missed and overdue rounds; actual round durations.
- Frequently missed tasks, outstanding maintenance/supply issues and completion trends by employee and department.
- Spot inspections with outcome, reviewer, automatic time and explanation. Failed inspections request a redo while preserving the original completion and inspection.
- Checklist template and timetable editing. Retire templates without deleting their historical task records.
Keep full management reports and inspection/template controls out of the shared front desk login. Operational issues and handoff remain visible to authorized staff.

## Technical implementation
1. Add a new operations module within the existing Vite/React Router app: `/frontdesk/operations`, its Front Desk navigation entry and Reception summary. Add a protected management view in the existing admin shell.
2. Use additive Lovable Cloud migrations for versioned task templates/areas, shared operational shifts, round/checklist instances, append-only task actions, issues and inspection history. Reference existing staff, scheduled shifts and spa appointments only where applicable. Snapshot labels/frequencies so template edits cannot rewrite historical checklists.
3. Enforce authorization and required initials/explanations in database functions, not only in the screen. Keep staff submission permissions separate from management inspection/template permissions. Use server timestamps and America/Detroit display/due-time calculations.
4. Keep business-operation shifts separate from payroll clock entries. Do not rewrite existing clocks, staff roles or customer records. Link published schedules where useful and allow management to define shared opening/closing boundaries.
5. Use narrowly scoped, authorized realtime updates for these operations records. Keep due-state refresh local to the open screen rather than adding idle polling jobs.
6. Apply semantic design tokens for the mockup's cream/tan appearance and green/amber/red/neutral statuses. Use readable tables on desktop and task rows on small screens; the uploaded mockup is reference only and will not be embedded as a screenshot.

## Verification before completion
- Test two employees using one shared login: different initials on individual tasks, missing initials rejected, automatic timestamps and unchanged shared-account permissions.
- Test two devices contributing to one round without overwriting completions.
- Test opening and closing shifts, five independent rounds, added rounds and separate opening/closing duties. Completing Round 1 must never complete Round 2.
- Test all six restroom areas, three separate locker rooms and every seeded duty without grouped completion.
- Test Needs Attention explanation, issue resolution, due/overdue boundaries, handoff and uninterrupted reception/clock-out.
- Test appointment-linked spa duties without altering appointments or triggering customer messages.
- Test template changes preserving old records and inspection/redo preserving original staff initials/times.
- Test management restrictions, signed-out/customer access denial, shared-login inability to inspect private management reports, Detroit date boundaries and cross-device updates.
- Add focused automated tests for required initials, independent rounds, progress/overdue rules and preservation of history. Check the running staff/management workflows on desktop and phone; use isolated test records, never production messaging or real employee performance entries.

## Scope boundary
The core recurring task breakdown is supplied in the two uploaded briefs. Exact additional opening/closing-only and service-specific therapist procedures can be configured by management; no unsupported treatment protocols will be invented. The mockup's names, times and task totals are illustrative, not live data. No app or database changes occur until this plan is approved.
