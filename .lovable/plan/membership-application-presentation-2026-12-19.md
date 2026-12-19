# Membership application presentation

## Changes

1. Remove the personal-review and 24–48-hour response promises from the membership application, its submission confirmation and its application-received email. Keep the existing acknowledgment of receipt and unrelated content; add no replacement timing or approval promises.
2. Move the existing optional **Member Referral** field near the top of the application, before the longer wellness questions. Highlight it with the wording **“A member referral is highly favorable.”** Keep its current validation and do not make referrals mandatory.
3. Make **Applications → Application Details** show the complete recorded application whenever an applicant is opened—not a shortened summary, and not automatic full applications in chat.
   - Include personal and contact details, the full address, membership choices, referral, previous membership, all selected goals/services/motivations, every “Other” response and both written wellness answers.
   - Preserve complete written answers and line breaks without truncation.
   - Show every recorded agreement and acknowledgment, including the application’s liability-waiver answer separately from any later waiver status.
   - Distinguish an unanswered or historically unrecorded value from an explicit “No”; never invent historical answers.
   - Keep payment details masked, showing only safe card information already available to staff.
   - Check how the recorded SMS consent can be shown alongside the application without mistaking a later consent change for the submitted answer.
4. Keep existing staff actions, notes, application histories, prices, payment requirements, approval rules and access restrictions unchanged. Send no messages or test applications to real people.

## Technical details

- Update the presentation in `src/pages/Apply.tsx` and `src/pages/admin/Applications.tsx` and the `application_submitted` template in `supabase/functions/send-email/index.ts`.
- Compare all submitted form values and their saved destinations with the admin detail view before adding missing displays. Verify any consent or historical-answer lookup against the actual saved records and existing access rules first.
- The current detail view already includes many application fields; extend it rather than replacing the staff workflow. Its legacy acknowledgment display conditionally hides newer acknowledgment fields; preserve the legacy explanation while showing all recorded answers accurately.
- Do not introduce a new table or change historical records for this presentation request. If a submitted answer has no retained historical record, show that it was not recorded rather than reconstructing it.
- Search matching public and email copy for the same personal-review/timing promises and remove matching instances only. Preserve unrelated review, resubmission and operational wording.

## Verification

- Check the application on desktop and phone: referral appears near the top, remains optional, and the removed promises are absent before and after submission.
- Check Application Details with simulated complete, long-answer and legacy applications: every recorded answer is visible, full text remains readable, and missing answers are not displayed as false answers.
- Inspect the application-received email without sending it to a client.
- Confirm no prices, approval rules, payments or live applicant records changed; resolve any reported build errors before completing the work.
