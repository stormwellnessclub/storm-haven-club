# Front desk: stop showing "Cancelled" on people

## What staff will see after this
- **Member Lookup (front desk):** people whose membership is cancelled no longer appear in member search at all. Typing their name shows "No members match", the same as anyone who was never a member. No "Cancelled" badge, no profile, no dates.
- **Check-in screen:** if a cancelled person is scanned or searched, staff see a plain neutral message: "No active membership — please see a manager." It never says "cancelled" or "subscription canceled".
- **They still can't get in.** The check-in block stays exactly as it is today; only the wording staff see changes.
- **Admins (you and managers) see everything as before** in the admin Members area, including cancelled status and history.
- If a cancelled person also buys classes or spa as a non-member, they still show up through the normal non-member/visitor lookup, without any "cancelled member" label.

## What does not change
- No member records, statuses, payments, contracts or history are changed or deleted.
- No messages go out to anyone.
- Frozen, past-due and other front desk warnings stay as they are (tell me if you want those softened too).

## Technical details
- `src/pages/frontdesk/Members.tsx`: add `.neq("status","cancelled")` to both member search queries; remove the "Cancelled member — do not check in" label branch.
- `src/pages/FrontDesk.tsx`: change the `subscription_canceled` block text (and any cancelled-status banner) to "NO ACTIVE MEMBERSHIP" / "Please see a manager." Check-in eligibility logic (`evaluate_member_check_in_eligibility`) untouched.
- Check the shared `MemberDetailSheet` in `viewerMode="frontdesk"` and front desk POS search for any visible "cancelled" status text and neutralize it for front desk only.
- Verify in the browser that admin views are unchanged; record the rule in memory (front desk never sees cancellation status).
