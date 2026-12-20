# Pause Noor Abdelhak’s account and billing

## Requested outcome
Pause automatic collection of both Noor’s monthly dues and annual fee until the owner explicitly asks to resume. Keep new bills as drafts for later review, without forgiving them. Block facility check-in and show “Account paused” for Noor. Do not cancel her contract.

## Steps
1. Reconfirm Noor’s linked monthly-dues and annual-fee subscriptions directly in Stripe, including any existing pause, pending cancellation, scheduled changes and unpaid invoices.
2. Set payment collection on those two subscriptions to `keep_as_draft`, with no automatic resume date. Make no charge, refund or cancellation.
3. Read both subscriptions back directly from Stripe to verify the saved pause. Check existing unpaid invoices separately: pausing collection does not stop retries on bills created before the pause. If any are present, report them without voiding or forgiving them; do not claim all collection has stopped until those are addressed.
4. Before changing membership status, inspect its triggers and notification paths to ensure the administrative pause sends no email or text. Use the existing `suspended` status for Noor only, not a membership freeze; record the administrative action without overwriting historical records. The live eligibility function already denies facility access for `suspended` and billing status updates do not reactivate that status.
5. Show the exact label “Account paused” for Noor on the facility-access/check-in displays and her account, without changing other members’ labels or statuses. Keep her account sign-in and contractual records accessible.
6. Verify the saved status, denied facility check-in and displayed label, including that a subsequent billing update cannot reactivate her. Add focused tests for the changed display rule and access behavior. Check for any remaining access path that could bypass the pause.
7. Report what is paused, what remains for review, and whether any previously created invoice can still collect payment.

## Leave unchanged
- Commitment dates and existing bookings; do not cancel or reschedule appointments
- Subscription prices and billing dates
- Application, agreements, waivers and payment history; only the requested administrative status change and audit entry. The existing Stripe webhook may synchronize subscription status, next billing dates and update timestamps.
- Existing invoices and debts
- Scheduled jobs; website changes are limited to the requested “Account paused” display

No pause-notification emails or texts will be sent. The website’s pause action and subscription-update handler do not send a pause notification. Unrelated previously scheduled communications are outside this request. This is an administrative account pause plus a billing-collection hold, not a membership freeze or cancellation. The downloadable contractual record and separate private attorney note remain separate, unapproved work; they are not included in this billing request.

## Technical details
- Use Stripe subscription updates with `pause_collection: { behavior: "keep_as_draft" }`, no `resumes_at`.
- Read the exact update operation and parameter documentation before submitting it.
- Target only the verified subscriptions linked to Noor Abdelhak, member STM-000234.
- Preserve the original Stripe subscription state in the execution evidence and verify the new state with direct retrieval, not search.

- Existing database support confirmed: `members.status` accepts `suspended`; `evaluate_member_check_in_eligibility` returns `membership_suspended`; `apply_billing_status_change` only transitions active/past_due. Use these existing mechanisms, with no new status or freeze record.
