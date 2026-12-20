# Pause Noor Abdelhak’s billing

## Requested outcome
Pause automatic collection of both Noor’s monthly dues and annual fee until the owner explicitly asks to resume. Keep new bills as drafts for later review, without forgiving them. Do not cancel her contract or change her facility access.

## Steps
1. Reconfirm Noor’s linked monthly-dues and annual-fee subscriptions directly in Stripe, including any existing pause, pending cancellation, scheduled changes and unpaid invoices.
2. Set payment collection on those two subscriptions to `keep_as_draft`, with no automatic resume date. Make no charge, refund or cancellation.
3. Read both subscriptions back directly from Stripe to verify the saved pause. Check existing unpaid invoices separately: pausing collection does not stop retries on bills created before the pause. If any are present, report them without voiding or forgiving them; do not claim all collection has stopped until those are addressed.
4. Report what is paused, what remains for review, and whether any previously created invoice can still collect payment.

## Leave unchanged
- Membership status, access, commitment dates and booking privileges
- Subscription prices and billing dates
- Application, agreements, waivers and payment history; no manual edits to membership records. The existing Stripe webhook may synchronize subscription status, next billing dates and update timestamps.
- Existing invoices and debts
- Website code and scheduled jobs

No pause-notification emails or texts will be sent. The website’s pause action and subscription-update handler do not send a pause notification. Unrelated previously scheduled communications are outside this request. This is a billing-collection hold, not a membership freeze or cancellation. The downloadable contractual record and separate private attorney note remain separate, unapproved work; they are not included in this billing request.

## Technical details
- Use Stripe subscription updates with `pause_collection: { behavior: "keep_as_draft" }`, no `resumes_at`.
- Read the exact update operation and parameter documentation before submitting it.
- Target only the verified subscriptions linked to Noor Abdelhak, member STM-000234.
- Preserve the original Stripe subscription state in the execution evidence and verify the new state with direct retrieval, not search.
