# Let you charge and activate first; get the Membership Agreement signed at the front desk or on their dashboard

## What I found

- Activation charges are being refused because the approved person has not yet signed the Membership Agreement. It is not a card decline; nothing reaches the card.
- The screen does not say that. It shows "Edge Function returned a non-2xx status code" instead of the reason, which is why it looked like charges were failing for no reason.
- Waiting on you right now:
  - Reyann Nassar (Gold): signed today at 5:52 PM Michigan time. Nothing blocks her.
  - Narjess Al-Awady (Gold): not signed, so she is refused today.
  - Lara Hazimeh (Silver): was unsigned when you got the error; her record now shows cancelled.
- Today the agreement sits in the member's Waivers tab and on their Membership page, not at the top of their dashboard.
- I could not see each earlier refused attempt: the saved activity log only goes back a few minutes.

## What will change

1. You can activate and charge without the signature
   - Remove the block in all places it exists: the activation charge, the payment link, the member's own activation payment, bulk activation, and the final "make active" step.
   - Nobody is charged by this change itself. It only stops refusing you when you press the button.

2. Front desk is alerted at check-in
   - When a member who has not signed checks in (scan or name search), the front desk sees a clear notice: "Needs to sign Membership Agreement", with a button to pull it up for the member to sign on the spot.
   - The notice appears at the first check-in and every check-in after, until it is signed. It does not stop them from entering.
   - The same label shows on their member page for staff.

3. Easy to find for the member
   - The moment they open their dashboard, the Membership Agreement is the first thing at the top: a short line and one button, "Review and sign Membership Agreement".
   - It stays there until signed, then disappears.
   - Signing uses the same steps as now: initials, the 12-month commitment acknowledgment, typed or drawn signature.

4. They can always view it
   - Before signing: an "Open Membership Agreement" link to read the full document.
   - After signing: their signed copy stays in their account (Waivers and Membership pages) with the date, to open any time.

5. Clear messages for you
   - When a charge really is refused (declined card, no card on file), the screen shows the plain reason instead of the technical line.
   - Remaining "new Membership Agreement" wording in the charge step becomes "Membership Agreement".

## What stays the same

- The agreement document, initials, commitment acknowledgment and every saved signature.
- Existing members at annual renewal: a missing signature only flags them for you.
- Prices, amounts, start dates. No one is charged, activated, cancelled or messaged while I build and check this.

## One thing to know

- A person charged before signing has not yet accepted the 12-month commitment in writing. If they dispute a charge before signing, there is no signed agreement to show for that period. The front desk notice is what closes that gap, so it will stay visible until they sign.

## Optional ideas (not included unless you say so)

- An item on your to-do list when an activated member is still unsigned after a set number of days.
- A reminder email or text to unsigned members. Wording would need your approval.

## Checks

- Sample people only: an unsigned person can be activated and their charge step is no longer refused (charge itself stubbed); front desk notice shows at check-in and clears after signing; dashboard shows the agreement first and it opens; a declined card shows its own plain reason.

## Technical details

- Database migration: relax `enforce_new_member_agreement` so initial activation no longer raises when unsigned (keep the transition-marker protections); add `membership_agreement_required` to the `process_member_scan` result and the front desk search result from `membership_agreement_state_internal`.
- `supabase/functions/stripe-payment/index.ts`: remove the five `onboarding_complete` throws (around lines 1227, 3510, 3943, 4020, 4256); redeploy `stripe-payment` only.
- Client: drop `applicationHasCurrentAgreement` gates in `Applications.tsx` (lines ~488, 992, 1152) and the check in `useUserProfile.ts`; use `readFunctionError` in `Applications.tsx`, `MemberDetail.tsx`, `MemberDetailSheet.tsx`, `useAdminPayments.ts`, `BillingArrears.tsx`.
- Member dashboard: top banner driven by `useMembershipAgreement` (`required`), linking to `MembershipAgreementPanel`; panel already links the PDF and history.
- Front desk: notice in the scan result and member lookup card (`useMemberScanner`, front desk check-in views), with a "sign now" path that opens the member's signing screen; signing remains member-only (`sign_membership_agreement` requires the linked account).
- Update `membershipAgreementActivation.test.ts`, `membershipAgreementDatabase.test.ts`, `useUserProfile.test.tsx` to the new rule; add a scan-alert test.
