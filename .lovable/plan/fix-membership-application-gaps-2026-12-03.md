# Fix membership application gaps

## What I found
- The written answers (address, birthday, goals, essays) are being saved fine on recent applications.
- **Card details are missing.** Since Sept 9, 2026, 113 applications say a card was added, but the card type and last 4 digits were never saved. 50 of those also have no Stripe customer linked. So the review screen looks incomplete.
- **Self-referrals.** 5 applicants show their own name as the referring member (Marwa Alsaid, Liliane Idriss, Ayah Abouarabi, Farah Hassan, Areej Daghlas). The referral box says "Member's full name", so phones fill it in automatically with the applicant's own name.

## Plan
1. **Confirm the card cause first.** Check the payment function's logs and test the lookup on one recent application to see why card details come back empty.
2. **Fix card saving** so new applications store the card type, last 4 digits and expiry date reliably.
3. **Fill in past applications**: for each affected application that has a Stripe customer, look up its saved card in Stripe and add the details. For the ones with no customer linked, check Stripe by email and list any that still can't be matched, for you to review. Nothing is charged and nobody is contacted.
4. **Stop autofill in the referral box** and reject a referral that matches the applicant's own name, with a short note asking for a current member's name instead.
5. **Show a flag on admin** when an existing application lists the applicant as their own referrer, so you know to treat it as no referral. The answers already saved are not changed or deleted.

## Technical details
- `src/pages/Apply.tsx`: the referral `Input` gets `autoComplete="off"` and a non-name `name`. On submit, it is checked against the applicant's full name.
- Card details come from `stripe-payment` → `list_application_payment_methods`, with retries. Check edge logs for this action. The backfill runs server-side with read-only Stripe calls and updates only the `card_*` and `stripe_customer_id` fields on `membership_applications`.
- `src/pages/admin/Applications.tsx`: a "Self-referral" badge appears next to Referred By when it matches the applicant's name, ignoring capital letters.
