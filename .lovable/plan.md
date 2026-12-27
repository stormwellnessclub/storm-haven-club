# Why activation charges are being refused, and making the screen say so

## What I found

- When you press the button to activate a newly approved person and start their dues, the charge is refused if that person has not yet signed the Membership Agreement in their account. This is the rule you approved: sign first, then activate.
- The refusal is not a card decline. Nothing is sent to the card at all.
- The screen is not telling you that. Instead of the reason, it shows the unhelpful line "Edge Function returned a non-2xx status code". The real reason is being sent back, but the admin screens are not reading it. That is why it looks like charges are "not going through" for no reason.
- The people waiting on you right now:
  - Reyann Nassar (Gold): signed today at 5:52 PM Michigan time. Nothing is blocking her. She can be activated now.
  - Narjess Al-Awady (Gold): has not signed. Her activation will be refused until she does.
  - Lara Hazimeh (Silver): had not signed when you got the error earlier. Her record now shows as cancelled.
- What I could not confirm: the saved activity log only goes back a few minutes, so I cannot see each individual refused attempt from earlier today. If one was refused for someone who had signed, tell me the name and I will trace that one.

## What I will change

1. Show the real reason on screen
   - Every place where staff start a membership charge (Applications, the member page, the member side panel, the billing follow-up page) will show the plain reason, for example: "Narjess has not signed the Membership Agreement yet. She needs to sign it in her account before you can activate her."
   - Card declines, missing card and other refusals will also show their own plain reason instead of the technical line.

2. Show who is ready before you press anything
   - On each approved person waiting for activation, show one of two labels: "Agreement signed – ready to activate" or "Waiting on Membership Agreement signature".
   - When the signature is missing, the activate/charge button explains why it cannot be used instead of failing after you press it.

3. Wording
   - The refusal message still says "new Membership Agreement" in the charge step. Change it to "Membership Agreement", as you asked.

4. Checks
   - Check with sample people only: one signed, one not signed, one with a declined card. Confirm the right message appears for each and that no charge is attempted for the unsigned one.
   - No real person will be charged, activated, cancelled or messaged.

## What stays the same

- The rule itself: a new person must sign the Membership Agreement before activation or their first dues charge.
- Existing members at annual renewal: a missing signature only flags them for you; it does not stop billing or access.
- Prices, charge amounts, start dates and the agreement document.

## Optional ideas (not included unless you say so)

- An item on your owner to-do list the moment an approved person signs, so you know they are ready.
- A "Send signing reminder" button for people who have not signed. The message wording would need your approval first.

## Technical details

- `src/lib/functionError.ts` already has `readFunctionError`; use it in `Applications.tsx`, `MemberDetail.tsx`, `MemberDetailSheet.tsx`, `useAdminPayments.ts`, `BillingArrears.tsx` wherever `stripe-payment` is invoked for activation or subscription creation, before falling back to `error.message`.
- `supabase/functions/stripe-payment/index.ts`: five throws of 'The new Membership Agreement must be signed before activation.' (around lines 1227, 3510, 3943, 4020, 4256) change to "Membership Agreement"; redeploy `stripe-payment` only.
- Ready/waiting label reads `membership_agreement_state(member_id)` (staff-permitted) and reuses `applicationHasCurrentAgreement`; no schema change.
- Add a small test for the message mapping (unsigned agreement, decline, no card) beside the existing agreement tests.
