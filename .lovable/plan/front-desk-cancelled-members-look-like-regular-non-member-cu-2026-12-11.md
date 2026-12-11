# Front desk: cancelled members look like regular non-member customers

## What staff will see after this
- **Member Lookup:** people whose membership is cancelled no longer appear as members. No "Cancelled" badge, no membership dates or contract details.
- **They appear as a regular non-member customer instead**, the same as anyone who buys classes or spa without a membership. Front desk can still find them, sell to them and book them at non-member prices, with nothing hinting they were ever a member.
- **Check-in:** they are treated like any non-member: no member check-in. If something still blocks them, staff see a neutral "No active membership — please see a manager", never "cancelled".
- **Only admins and managers** see the cancellation, history and contract in the admin Members area, exactly as today.

## What does not change
- No records, payments, contracts or history are deleted; the membership record stays for admins.
- No messages go out to anyone.
- Frozen and past-due warnings stay as they are.

## Technical details
- Front desk member search (`src/pages/frontdesk/Members.tsx`, front desk POS/check-in search): exclude `members.status = 'cancelled'`; drop the cancelled badge text.
- Make sure each cancelled member with an account has a non-member customer record so they show in the non-member/visitor lookup (create a `non_member_profiles` row from their profile only where missing; no member data copied beyond name/email/phone). Existing app rule already routes cancelled people to the non-member portal and prices.
- `src/pages/FrontDesk.tsx`: replace "SUBSCRIPTION CANCELED" wording with neutral text; check-in eligibility logic unchanged.
- Front desk view of the shared member detail sheet: hide cancelled status text.
- Admin pages untouched. Save the rule to memory: front desk never sees cancellation status.
- Verify in the browser as front desk and as admin.
