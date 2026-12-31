# Merge Ammanee Mohammad’s duplicate client records

## What was found
- There is one actual login for `ammohamm@umich.edu`, created March 26, 2026.
- The March 26 non-member record incorrectly stores her profile-record ID as its user ID. The November 26 non-member record stores the actual login ID.
- Her actual login has six class passes, six class bookings and 51 training appointments. One manual charge is attached to the incorrect ID.
- The older client record has the Stripe customer connection, saved-card details and a signed waiver; the newer record has another signed-waiver date and her current contact number.
- The non-member list currently does not exclude records marked as merged, although training client pickers do.

## Merge steps
1. Inspect every reference to both client records and both identifiers, including purchases, payment attempts, waivers, notes and imported records. Check the existing Stripe customer’s identity read-only before retaining its saved-card connection. Do not assign benefits or money merely because the emails match.
2. Keep the November client record linked to her actual login as the canonical account. Preserve its current contact details, retain the older contact information in private history, and preserve both waiver records and their original signing dates.
3. Retain the existing Stripe customer/card connection without moving cards in Stripe or creating a new customer. If identity or a conflicting payment connection cannot be verified, stop that part and report it.
4. Relink the older manual charge and any other verified related records to the actual account in one guarded transaction. Keep existing booking, pass, appointment and payment record IDs; do not add credit, recreate bookings or change payment status.
5. Mark the older non-member record as merged into the actual login, retaining it as history rather than deleting it.
6. Make the existing non-member lists exclude merged records, including the fallback account lookup, so Admin and Front Desk show one client. Retain access to historical information through the canonical account.
7. Verify one visible client, unchanged pass balances and appointment counts, preserved charge history, preserved waiver evidence, and the correct card connection. Test the merged-record filtering and check the Admin and Front Desk screens without charging or sending messages.

## Boundaries
- No account deletion, password changes, charges, refunds, cancellations, emails or texts.
- Do not merge unrelated people or alter any other client.
- Do not publish automatically; report whether the screen correction still needs publishing.

## Technical details
- Canonical login: `64a685d4-59b9-41b4-980b-a4e4581350a6`.
- Canonical non-member record: `9a744179-02ba-45bd-bdcf-2bbebbce7e2d`.
- Older non-member record: `69c84fcf-2f4e-40f2-b3a5-359102d9eeb5`.
- Incorrect user identifier / actual profile-record ID: `23da3e1e-281e-4f50-a64a-5686a07784bc`. Do not mark the real profile as merged; only the older duplicate non-member row.
- Use the existing `merged_into_user_id` field; no new merge schema is proposed unless reference inspection reveals a necessary preservation gap.
- Scope the screen correction to `NonMemberAccounts` and account lookups sharing its merged-record assumption.

## Other pending requests
- Linda Hakim: upgrade the January 2, 2027, 10 AM wrap from 70 minutes/$220 to the active 90-minute Extended treatment/$290 with 20-minute cleanup, preserving the appointment ID and all information. Recheck availability and restrictions before saving. No charge or messages. This remains pending and is not part of this merge approval.
- Training moves: drag appointments between times/trainers and reduce repeated override prompts. The specific blocked appointment and who gets the remembered override choice remain unconfirmed; no scheduling-rule changes are authorized by this merge plan.
