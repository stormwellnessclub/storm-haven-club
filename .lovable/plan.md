# Noor Abdelhak — downloadable contract record

## What you will get
One folder in your Files, downloadable as a single zip:

1. **Noor Abdelhak — Membership Record (PDF)**
   - Member details (ID STM-000234, Silver monthly, start date, card ending only)
   - Full timeline in Michigan time: account created, liability waiver signed, card saved, application submitted, approval, annual fee payment, activation email, first dues, activation, membership agreement signed, later dues payments
   - Every application answer, in full
   - The six acknowledgments she ticked, in the exact wording shown on the application the day she applied
   - Every email on file to her (type, subject, date and time, delivery status)
   - Text-message consent entries
   - A plain "what the record does and does not hold" section: signatures are saved as date and time only (no typed name, drawn signature or internet address); the membership agreement was signed 2 hours 18 minutes after activation; no step-by-step application status history; the application was last edited Dec 3, 2026 with no note of what changed
2. **Membership Agreement, version 1.0 (original PDF, 4 pages)** — the unchanged source file, with a note of the date it was last changed (January 19, 2026)
3. **Liability Waiver, version 1.0 (original PDF, 2 pages)** — the unchanged source file, last changed February 9, 2026

## What I will not do
- No changes to Noor's membership, billing, application, or any other record
- No changes to the website or the agreement documents
- No messages sent to anyone
- Nothing invented: anything not recorded is shown as "Not recorded"
- Full card number and other payment secrets are never included

## Optional
- Confirm each payment directly against Stripe (read-only) and add the Stripe receipt references to the record. Say the word and I will include it.

## Technical details
- Read-only database queries for `membership_applications`, `members`, `profiles`, `email_audit_log`, `payment_attempts`, `card_setup_attempts`, `admin_action_log`, `sms_consent_log`, `agreements`.
- Source PDFs copied unmodified from `src/assets/agreements/membership-agreement.pdf` and `liability-waiver.pdf`; git history (`55621e7f`, `eee68c14`) cited for last-changed dates; SHA-256 of each file printed in the record.
- Acknowledgment wording taken from `src/pages/Apply.tsx` at commit `86e28caf` (the last change before her submission).
- Record PDF generated with a script outside the project and saved under `/mnt/documents/noor-abdelhak-record/`, plus a zip; pages rendered and checked before delivery.
