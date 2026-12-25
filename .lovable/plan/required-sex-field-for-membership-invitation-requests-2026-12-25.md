# Required Sex field for membership invitation requests

## Scope
Add a required **Sex** field with **Female** and **Male** choices to the Request an Invitation form. Keep every existing field and all current invitation messages and staff approval steps unchanged.

## Changes
1. Add the Sex selection to the public form with no preselected answer. Show a clear validation error and prevent submission until an answer is chosen.
2. Save the answer with the invitation request. Require a valid choice in both the form validation and the server submission handler.
3. Show Sex in Membership Invitation Requests in admin and include it in the existing export and new-request owner notification.
4. Preserve original requests when the same email submits again. Include Sex in the recorded later submission details so staff can see changes without replacing the original answer.
5. Leave existing requests untouched. Display **Not recorded** for older requests with no answer; do not guess anyone’s sex.

## Technical details
- The inspected `membership_interest` table has no Sex column. Add a nullable `sex` text column with a check allowing only `female`, `male`, or null. Null preserves existing records; new submissions require a choice in the handler.
- Update `MembershipInterestPage`, `membershipInterestSchema`, and the `membership-interest` handler together.
- Update the admin request types, details, later-submission display and CSV export.
- Keep existing access rules and invitation sending/tracking unchanged. Do not add automatic requester emails or texts or change membership eligibility or pricing.
- Deploy only the updated `membership-interest` function after the schema and code changes.

## Verification
- Tests reject missing, blank and invalid choices and accept Female and Male with otherwise valid form details.
- Test that a changed repeat submission records the Sex answer without overwriting the original request.
- Check the form on desktop and phone, the admin display/export, and older requests with no answer using simulated data, without sending production messages as tests.
- Check the final build result and confirm the new column exists.
