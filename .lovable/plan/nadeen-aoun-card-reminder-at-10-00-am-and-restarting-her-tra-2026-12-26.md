# Nadeen Aoun: card reminder at 10:00 AM and restarting her training payments

## What you asked for

1. Send Nadeen one email and one text at **10:00 AM Michigan time today, December 26**, asking her to add a card on file.
2. Restart her personal training payments now, so they can be tracked even though she has no card saved yet.

Nothing is charged today. Her membership and annual fee stay cancelled.

## What I found

- Nothing is scheduled for her right now, and no card link exists.
- Her Stripe record (`cus_V1u1ZZZtNAWmlI`) has no card. Her 80 Pack shows four unpaid payments of $614.29, due January 6, February 6, March 6 and April 6, 2027.
- The existing restart action refuses to run without a saved card, so it cannot be used as it is.
- The existing "send card link" option is built for non-member accounts, uses different wording, and sends straight away. It cannot send your approved wording at a set time.
- A Stripe card link stops working 24 hours after it is made.

## Part 1: the 10:00 AM email and text

- Wording, exactly as you approved, for both:
  "Hi Nadeen, please add a card on file for your personal training payments using the secure link below. Thank you, Storm Wellness Club."
- Email goes to nadeenwaoun@gmail.com; text goes to (313) 676-2753 through the normal text sender, which checks her consent (it is recorded as on).
- The link opens a Stripe page that only saves a card on her record. It cannot charge her.
- The link in the message will not expire after 24 hours: each time she opens it, a fresh card page is made for her. It stops working once her card is saved.
- A one-time timer sends both at 10:00 AM and then removes itself. A record is claimed before sending, so each message can go out only once, even if something runs twice.
- When she saves a card, it becomes the card used for her training payments, her payment records show the new card, and it appears on your dashboard to-do list.
- No follow-up reminder is sent, because no follow-up wording has been approved. If she has not added a card, you will see that in her training payment record.

## Part 2: restarting her payments without a card

- Create the new payment plan in Stripe for her existing 80 Pack:
  - January 6, February 6, March 6, April 6, 2027
  - $632.95 each ($614.29 training + $18.66 processing fee)
  - Ends after April; no May payment
- Link her package and all four payments to the new plan, so each one shows as scheduled, paid or failed in her record.
- Until she adds a card, her record shows "No card on file" instead of the old Amex 1005.

**What happens if she still has no card on January 6:** Stripe will try the payment, it will fail, and it will show as a failed payment in her record and in your failed payments list, the same as any declined training payment. As soon as she saves a card, the next attempt uses it.

## Checks before anything goes live

- Automated tests for: restart with no card creates the plan with the right four dates and amounts; restart never charges today; the reminder cannot send twice; the link only ever opens a card page for Nadeen's own Stripe record.
- No test messages go to Nadeen or any real client.
- After restarting, I read back from Stripe and our records: the four dates and amounts, no May payment, no charge today, and that her package and four payments are linked.
- Before 10:00 AM, I confirm exactly one email and one text are queued, and which Stripe record the link belongs to.

## Not included

- No change to her membership or annual fee.
- No change to Susu's plan.
- No refunds, cancellations or charges.

## Technical details

- `admin-create-pt-payment-plan/replaceCancelledSchedule.ts`: add an explicit `allowNoCard: true` option to `replace_cancelled_schedule`. When set and the customer has no card, create the subscription schedule without `default_payment_method` (it then falls back to the customer's default card once one exists) and store null card fields on the installments. Default behaviour without the flag is unchanged. Extend `replaceCancelledSchedule_test.ts`.
- New table `card_link_requests` (member, Stripe customer, purpose, private token hash, send time, email/text claimed-at stamps, completed-at); service-role only, with grants and RLS.
- New edge function `card-link`: 
  - internal-token call (from the timer) sends the email through `send-email` (new template type carrying the approved wording) and the text through `send-sms` without `bypassConsent`, claiming each channel atomically first;
  - public GET with the token creates a setup-mode Checkout Session for the stored customer only and redirects to it; returns no private data; refuses once completed.
- `stripe-webhook`: on a completed setup session with `purpose: pt_card_on_file`, set the customer's default payment method, update the unpaid installments' card brand and last 4, mark the request completed, and add an owner to-do item.
- One self-removing `pg_cron` timer at 15:00 UTC December 26, 2026 calling `card-link` with `public.internal_task_token()`; no polling job.
- Deploy `admin-create-pt-payment-plan`, `card-link`, `send-email`, `stripe-webhook`; then run the restart for pass `4d29ab59-c656-4fd9-8c03-f20ae5fb6da0` with start 2027-01-06, 4 payments, 61429 + 1866 cents, remaining 245716 cents.
- Update the memory note on Susu and Nadeen's training payments with the new status.
