# Fix the six remaining security items

Your three answers are built in. Nothing changes until you approve this.

## What you and your clients will notice

1. **Café reviews (your answer: keep as it is, but flag bad ones to you)**
   - Reviews keep appearing on the menu right away, exactly as today. The 16 reviews already showing stay up.
   - Any review of 3 stars or fewer shows up in a new "Reviews to look at" box on the admin dashboard, seen by admins only. Clients and other staff never see the flag.
   - Each flagged review shows the item, the stars, the comment and who wrote it, with two buttons: **Hide from menu** and **Leave it up**. Either one clears it from the box.
   - There are no low reviews today (all 16 are 5 stars), so the box stays hidden until one comes in.
   - I mark the security item as intended, since reviews publishing straight away is your choice.

2. **Aella Sculpt pricing (your answer: active members only)**
   - Only active members get the member price on Aella Sculpt packages. Frozen and past-due members see and pay the regular price until they are active again.
   - The price shown on the page and the price charged at checkout will match.
   - Today that affects 5 frozen and 7 past-due members. Packages already bought are not changed.

3. **Body roller presale email (your answer: keep as it is)**
   - No change. Admins can still add addresses by hand. I mark the security item as intended.

## What nobody will notice (membership application form)

4. **Card step: other people's cards.** Today, typing an email that already has a payment record attaches the new card step to that person's record. After the fix, the form only reuses a record that the application form itself created for someone who has no membership or account yet; otherwise it starts a fresh one. Applicants see no difference.

5. **Card step: blocked list.** Today the form gives a different answer for a blocked email, so anyone could test which emails are blocked. After the fix, the form answers the same way for everyone. Blocked people still cannot become members: staff approval and every booking and purchase keep refusing them. My first step is to confirm the approval step refuses a blocked email; if it does not, I add that check there.

6. **Application confirmation email.** Today anyone can test whether an email applied in the last hour, and can make the confirmation send again and again. After the fix, the answer is the same whether or not that person applied, and the confirmation goes out only once per application.

## How I check it

- Automated tests for each rule: member price only for active members; low reviews are flagged and high ones are not; the card step never attaches to an existing member's record; the confirmation sends once.
- I try the application form up to the card step, the Aella Sculpt page as an active, frozen and non-member account, and the dashboard box, in the preview at phone and computer size.
- No real cards are charged and no real emails or texts are sent as tests.

## Technical details

- `supabase/functions/aella-sculpt-checkout/index.ts`: member lookup requires `status = 'active'`; `SculptBooking.tsx` uses the same test for the displayed price.
- `cafe_reviews`: one new nullable column recording when an admin cleared the flag; no existing column changes. New dashboard card in `src/pages/admin/Dashboard.tsx`, admin and super admin only, reading reviews with rating 3 or lower and no cleared date. "Hide from menu" sets the existing `moderation_status` away from `approved`.
- `supabase/functions/stripe-payment/index.ts` (`create_application_setup`): reuse a Stripe customer only when its metadata source is `membership_application` and no member or account is linked to it; remove the distinguishable 403 for blocked emails.
- `supabase/functions/send-email/index.ts`: `application_submitted` returns the same response with or without a recent application, and skips sending when `email_audit_log` already has that confirmation for the address in the last hour.
- Redeploy `aella-sculpt-checkout`, `stripe-payment`, `send-email`.
- Security findings: mark four as fixed (`0990bcc80d1552aa`, `d78d6c93318bb1c0`, `780c37bbb6eeb45d`, `873d73e3c1ba5fef`) and two as intended (`b94fb32d132c52c5`, `ba0bf8b75ad3b0bf`). Items marked as intended can only be restored by you, in the Security tab.

## Optional ideas

- Also send you a text or email when a low café review comes in, not only the dashboard box.
