# Noor Abdelhak — attorney-ready contract record

## Purpose
A complete, factual file you can hand to your attorneys before they draft their letter, and before any cancellation. It is prepared for you and your attorneys, not sent to Noor.

## What you will get
One folder in your Files, downloadable as a single zip:

1. **Noor Abdelhak — Membership Record (PDF)**
   - Member details (ID STM-000234, Silver monthly, start date, card ending only)
   - Full timeline in Michigan time: account created, liability waiver signed, card saved, application submitted, approval, annual fee payment, activation email, first dues, activation, membership agreement signed, later dues payments
   - Every application answer, in full
   - The six acknowledgments she ticked, in the exact wording shown on the application the day she applied
   - Every email on file to her (type, subject, date and time, delivery status)
   - Text-message consent entries
   - Sent to you separately in the private note, not in this PDF — what the record does and does not hold: signatures are saved as date and time only (no typed name, drawn signature or internet address); the membership agreement was signed 2 hours 18 minutes after activation; no step-by-step application status history; the application was last edited Dec 3, 2026 with no note of what changed
2. **Membership Agreement, version 1.0 (original PDF, 4 pages)** — the unchanged source file, with a note of the date it was last changed (January 19, 2026)
3. **Liability Waiver, version 1.0 (original PDF, 2 pages)** — the unchanged source file, last changed February 9, 2026

Separately, for you only (not in the folder or zip): **Private note — points to raise with your attorneys**, a short document listing the weak points above.

## What I will not do
- No cancellation of her membership or billing now; that waits for your word after the attorneys' letter
- No edits to any of her records, so everything stays exactly as it was when the dispute began
- No changes to Noor's membership, billing, application, or any other record
- No changes to the website or the agreement documents
- No messages sent to anyone
- Nothing invented: anything not recorded is shown as "Not recorded"
- Full card number and other payment secrets are never included

## Added for the attorneys
- Her visit history (check-ins), bookings and any staff notes or support messages on file, listed by date, so they can see how she has used the club
- Each payment confirmed directly against Stripe, read-only, with the receipt references
- The record's weak points are sent to you separately, in a private note for you only, and are kept out of the record file
- I am not a lawyer: the file states what is recorded; anything about what it could mean is sent to you separately in that same private note, not in the file; which parts go to Noor is the attorneys' decision

## Later, only when you say
- Cancel her membership (after you cancel in Stripe or ask me to), recorded the usual way

## Not included
- Any opinion on safety, reviews or her claims

## Technical details
- Read-only database queries for `membership_applications`, `members`, `profiles`, `email_audit_log`, `payment_attempts`, `card_setup_attempts`, `admin_action_log`, `sms_consent_log`, `agreements`, `check_ins`, `class_bookings`, `member_notes`, `email_conversations`/`email_messages`; Stripe via read-only GET calls only.
- Source PDFs copied unmodified from `src/assets/agreements/membership-agreement.pdf` and `liability-waiver.pdf`; git history (`55621e7f`, `eee68c14`) cited for last-changed dates; SHA-256 of each file printed in the record.
- Acknowledgment wording taken from `src/pages/Apply.tsx` at commit `86e28caf` (the last change before her submission).
- Record PDF generated with a script outside the project and saved under `/mnt/documents/noor-abdelhak-record/`, plus a zip; pages rendered and checked before delivery.
