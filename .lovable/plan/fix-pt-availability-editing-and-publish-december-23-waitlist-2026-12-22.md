# Fix PT availability editing and publish December 23 waitlist times

## Requested result
- Tapping Edit on Storm’s Wednesday hours visibly opens the filled-in editing form, ready to change and save.
- Only Wednesday, December 23, 2026 has Storm’s 5:30 PM and 6:30 PM times shown to clients as **Waitlist**, not ordinary request times.
- Preserve existing appointments, other Wednesdays, other trainers and unrelated availability. Send no messages or charges.

## What was checked
- The existing weekly-hours Edit action fills a form above the hours list, but does not scroll to or focus it. The owner reports that nothing seems to happen; confirm the visible behavior before finalizing the fix.
- Storm’s December 23 saved window is 4:30–7:30 PM and is marked internal-only. Do not publish the whole window just to expose two times.
- Three scheduled appointments start at 4:30 PM that day; all must stay untouched.
- The client time picker already supports Waitlist and On waitlist, and joining uses the existing PT waitlist.
- Current waitlist eligibility depends on appointments or pending requests filling a publicly visible time. The inspected hours/exception tables have no manual waitlist-only setting.

## Work in order
1. **Make Edit visibly respond.** Reproduce the reported action at phone and desktop sizes. Bring the filled-in form into view, focus its heading or first appropriate control, and clearly identify the row being edited. Preserve the existing fields, save validation and staff permissions. Apply the same visibility fix to the date-exception Edit action, which also fills a form above its list.
2. **Add a narrow date-specific waitlist setting.** Store explicit trainer/date/time markers in Lovable Cloud, writable only by authorized staff. These markers publish only their specified waitlist times, even when the surrounding working window is internal-only. They must fit the trainer’s actual working hours and must not bypass time off, class conflicts, past-time checks or service eligibility.
3. **Use the same rule in displays and submissions.** Return the marked times as Waitlist in the existing client time picker and permit joining the existing waitlist. Refuse ordinary requests for those marked times through both selected-slot and date/time submissions, including request-change paths that share the eligibility rule. Do not change staff appointment booking or automatically promote anyone.
4. **Save the two approved times.** Re-read Storm’s December 23 hours and any conflicting blocks immediately before saving. Save 5:30 PM and 6:30 PM markers for that date only. Leave the underlying internal-only window and all appointments unchanged.
5. **Verify the result.** Check the editing interaction and client Waitlist buttons on phone and desktop. Run isolated tests for the date-specific rule, waitlist joining, ordinary-request refusal and privacy. Re-read the two saved markers and original appointments. If this preview session lacks staff access, do not grant roles or bypass access; report which live checks remain unavailable.

## Technical details
- Editing: `src/pages/admin/PersonalTrainingTrainers.tsx`, `AvailabilityEditor` and `OverridesEditor`. Keep the existing in-place editors; do not add another page or modal.
- Proposed minimal table: `pt_trainer_waitlist_slots`, with an ID, instructor reference, Detroit date and one-hour start time; a unique instructor/date/start constraint prevents duplicate markers. Use a migration with staff-only policies. Do not add unrelated columns or recurring rules.
- Keep the staff day-window calculation distinct from public visibility. A shared marker eligibility helper should validate an explicitly published time against actual staff hours and blocking conditions without returning private calendar details to clients.
- Integrate with `pt_client_request_times_all`, the single-trainer generator where applicable, `pt_client_slot_is_open`, `pt_client_slot_is_full`, `pt_request_create`, `pt_waitlist_join` and affected request-change checks. Reuse existing result statuses and `PTOpenTimes` rendering.
- Test: December 23 at 5:30/6:30 is waitlist-only; ordinary requests fail through both input forms; waitlist join succeeds once and rejects duplicates; another Wednesday/trainer remains unchanged; hidden adjacent hours remain hidden; blocked/class-conflicting times stay unavailable; staff scheduling and existing appointments remain unchanged.
- Use isolated records for tests. No live client requests, waitlist entries, appointments, reminders or payment activity as tests.

## Scope boundary
This is a targeted editing fix and two date-specific waitlist publications, not a redesign of PT scheduling or a consolidation of its separate staff/client engines.
