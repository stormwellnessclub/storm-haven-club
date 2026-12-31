# Membership invitation journey: review and corrections

I compared your document with what the site does today. Most of the journey exists. Below is what already matches, what I will correct, and the wording that needs your approval.

## What I found

| Stage | Today | Result |
|---|---|---|
| 1. Sending an invitation | Staff press Send invitation on the Membership Invitation Requests screen. A private link tied to the person's request is created; sent time, who sent it, delivery status and first open are saved. Five-day reminder is off. | Matches. No invitation has ever actually been sent, so delivery is untested. |
| 2. Invitation email | Subject, heading, letter and button match your copy, but it still ends with "Each membership application is personally reviewed by our founder, Storm Durant." | Needs correcting |
| 3. Welcome screen | Heading, buttons and lobby photo match. Paragraph two still says "…which is why our founder personally takes the time to review each membership application." | Needs correcting |
| 4. Discover Membership | Opens the public Memberships page in a new tab. It shows tiers, benefits, prices, the annual fee and the 12-month commitment. It does not explain consideration, approval and activation, and it has no way back to the person's invitation (its buttons say "Apply for invitation"). | Incomplete |
| 5. Begin My Application | Opens the existing application directly and keeps the invitation. No extra screen. | Matches |
| 6. Payment summary | Appears only after a tier is chosen, updates when the tier changes, and sits before the card step. It lists first dues, the initiation/annual fee, processing fees and the initial total. It does not clearly state the recurring amounts and how often, or repeat the 12-month commitment. No tax line is shown. | Partly matches |
| 7. Final agreement | Commitment, initiation fee, Membership Agreement, waiver, card on file, readiness, the separate 12-month acknowledgment, initials and signature are all collected and saved with the agreement version and time. There is no explicit authorization of the itemized charges on approval, and the payment summary the applicant saw is not saved. The initiation fee line always says "$300" even where the summary shows a different fee. | Needs correcting |
| 8. Submission and charging | Submitting creates a pending application and saves the card without charging. Charges happen only when staff approve. The annual fee charge at approval has no protection against a double press or retry. | One gap confirmed; the rest to be tested |

## What I will change

1. **Remove founder-review wording** from the invitation email and the welcome screen, using your exact copy. The email will end with "An invitation to apply does not guarantee membership approval.", then "Storm Wellness Club" and "Belong to Something Different." I will also check the reminder, application-received and approval emails and remove any line saying the founder reviews applications. Signatures on later letters stay unless you say otherwise.
2. **Invitation email look**: confirm it uses the real logo and brand type, and adjust only if it reads like a notification.
3. **Discover Membership stays connected**: when opened from an invitation, the Memberships page shows a quiet line at the top and bottom, "Return to Your Invitation" and "Begin My Application", and its "Apply for invitation" buttons become "Begin My Application". Visitors without an invitation see the page exactly as now.
4. **Add the missing "how membership works" section** to that page (proposed wording below), placed after the tiers so the experience comes before the requirements.
5. **Payment summary**: rename to "Membership & Payment Summary"; add the selected tier, "Then [amount] every month" (or yearly for annual dues), "Annual fee [amount] each year", and "Initial 12-month membership commitment". A tax line appears only if billing actually charges tax on that item; I will confirm this against real billing first rather than assume.
6. **One authorization instead of scattered ones**: replace the fixed "$300" initiation line and the card-on-file line with a single authorization that reflects the applicant's own summary (proposed wording below). The commitment, Membership Agreement, waiver, 12-month acknowledgment, initials and signature stay as they are.
7. **Save what was authorized**: the exact authorization wording, agreement version, chosen tier, the itemized summary and the time are saved with the application and shown in the applicant's record in Applications.
8. **Charging safeguards**: a second press or retry of approval cannot charge the annual fee twice; if the price or terms at approval differ from what the applicant authorized, staff are stopped and told an updated authorization is needed before charging. Failed payments keep following the existing billing process.
9. **Screen-by-screen report**: a document with all 11 stages, each with the actual wording, a picture of the screen, buttons and where they go, what is saved, whether it was already there, corrected or incomplete, and whether it was tested.

## Wording for your approval

**How membership works (Memberships page)**

> Membership at Storm Wellness Club is by invitation. Each application is considered individually, and an invitation to apply does not guarantee approval.
> Your card is saved when you apply and is not charged. If your application is approved, your first dues and annual fee are charged, and your membership begins once that payment is successful.
> Every membership carries an initial 12-month commitment, paid in monthly installments.

**Payment authorization (final step of the application)**

> I authorize Storm Wellness Club to charge the card I have provided the initial amount shown in my Membership & Payment Summary if my application is approved, and the recurring dues and annual fee shown there afterward. I understand my membership is activated after that payment is successful, and that submitting this application does not guarantee approval.

If you want different words for either, tell me and I will use yours exactly.

## How it will be tested

Everything is checked with practice records only. No real invitation is sent, no real application is approved and no card is charged. The one thing that cannot be proven this way is a real email arriving; that needs one test invitation to your own address, sent only if you say so.

## Technical details

- Copy: `supabase/functions/_shared/membershipInvitationCopy.ts` (drop `review` founder sentence), `src/components/membership/InvitationWelcome.tsx`, `membership_invitation` branch of `send-email`; redeploy `send-email` and `membership-invite`.
- Discover link: pass the invite token (`/memberships?invite=…`) because the new tab does not inherit `sessionStorage`; `Memberships.tsx` validates it with `membership_application_access` before showing return links. Public prerendered page unchanged without a token.
- Summary: extend `membershipEstimate` output and `MembershipPaymentSummary`; verify amounts against Stripe price configuration used by `admin_create_member_subscription`.
- Authorization: new `ack_payment_authorization` entry in `application_signing` JSON plus `authorized_payment_summary` (tier, sex, founding, line items, totals, wording, agreement version id, timestamp). Additive only; legacy `ack_initiation_fee` / `ack_card_on_file` columns kept and still written.
- Charging: pass an application-scoped idempotency key to `charge_saved_card` from `Applications.tsx` (annual fee at approval), audit `admin_create_member_subscription` for the "already has annual fee subscription — proceeding" path, and compare current pricing with the saved authorized summary before charging. Tests for each rule.
- Report saved to Files as a PDF with Playwright screenshots (writes and payments intercepted).
