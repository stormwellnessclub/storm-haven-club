# Admin-only spa booking sources

## Goal
Save the available evidence of where a future spa booking came from and show it in the administrator's appointment details only. Customers will see no new question, label or dashboard section. Front desk and other non-admin users will not receive these details.

## What the current project confirms
- Spa appointments record who booked and which booking channel was used, but the inspected appointment and guest-checkout schemas have no marketing-source fields.
- Guest checkout reserves appointments through `reserve_spa_guest_checkout`; the signed-in booking hook also inserts appointments directly. Both paths need coverage.
- Administrator appointments use `useAdminSpaAppointments` and `SpaAppointmentEditModal`.
- The site already has separate analytics and advertising consent checks. Those remain authoritative.

## Implementation order
1. **Define honest source labels.** Distinguish Google ad, Google search, Facebook/Instagram ad, Facebook/Instagram referral, tracked email, tracked text, another referring site, and Direct / unknown. Label paid traffic only when an explicit campaign marker or appropriate ad-click evidence supports it. A missing source does not prove someone did not come from an ad. Keep the booking channel separate from the marketing source.
2. **Capture the available entry evidence.** Preserve the landing-page path, referring host and allowlisted campaign markers during navigation to spa booking. Retain the initial entry and latest explicitly tagged entry for the current visit so internal page navigation cannot replace the original source. Use existing tracked email/text links where possible; verify their redirects preserve a safe campaign marker. Do not collect full URLs, private link tokens, contact details, intake answers or unrelated query parameters. Honor analytics consent for visit-source collection and advertising consent for ad-click identifiers; clear disallowed pending evidence after a refusal. No fingerprinting or cross-device matching.
3. **Save evidence against the actual reservation.** Cover guest checkout, signed-in bookings, package-backed bookings and request-to-appointment conversions. Preserve a request's source only when there is an explicit request-to-booking link; never infer it from an email match alone. Carry guest source through payment redirects and reservation retries without overwriting the original. Staff-created bookings without linked evidence remain Staff booking / source unknown. Do not change prices, payments, booking eligibility or reminders.
4. **Make access genuinely admin-only.** Store attribution separately from appointment rows that customers can read. Restrict source reads to the existing admin/super-admin permissions, enforced in Lovable Cloud, not just by hiding a label. Validate and bound capture inputs server-side; permit a caller to associate source only with their authorized checkout, appointment or request. Customers and non-admin staff must not be able to read it. No broadening of existing roles or policies.
5. **Show a small Booking source section in admin appointment details.** Display the source label, campaign when available, landing page and evidence basis. Use Unknown / not recorded for older appointments and Consent declined when applicable. No source section in customer portals, public pages, confirmations, front desk or shared staff screens. Do not backfill Shahad's source from a timing-only match.
6. **Verify before completion.** Test tagged Google and Meta visits, Google organic referrals, tracked email/text entry, missing referrers, denied consent, navigation, payment returns and retries. Exercise every booking path. Verify an administrator can read attribution while a customer, front desk and other non-admin accounts cannot. Browser-check both administrator details and unchanged customer booking screens using isolated test data, without real charges or production messages.

## Technical details
- Add an admin-only attribution table keyed by appointment, plus protected short-lived capture records where needed to carry source through checkout/request completion. Use a migration and preserve existing records. Index association keys and enforce existing role checks.
- Do not put source JSON on publicly readable or customer-readable appointment/checkout rows. Keep raw ad-click identifiers out of the display and store them only if required and consent permits.
- Review existing campaign redirects and all booking creation paths before editing. Add shared source parsing and classification tests alongside existing tests; enforce source ownership and admin-only reads with access checks.
- Keep browser-rendering guards for public prerendered pages. Persist required attribution in Lovable Cloud, not durable browser storage.
- This change records information internally; it does not add new data sent to Google or Meta. Never send phone numbers or spa treatment names/categories to either platform. Compare collection with the pending policy wording and bring any newly needed disclosure back for approval before activation.

## Limits
This improves attribution for future bookings when evidence is available. It cannot reliably reconstruct past visits, identify word of mouth, or recover a referrer hidden by an app. A tracked link proves that link was used, not that the campaign alone caused the booking. No ads are launched and no emails or texts are sent by this work.
