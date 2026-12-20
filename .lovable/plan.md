# Versioned membership agreements and renewal signing

## Goal
Introduce the uploaded `SWC_Membership_Agreement.pdf` for all new members, preserve earlier agreement records, and require existing members to sign the new agreement at their next annual membership renewal.

## Confirmed findings
- The uploaded agreement has five pages, electronic acceptance wording, a twelve (12) month commitment, monthly installments toward an annual obligation, restrictions on voluntary early termination, and annual auto-renewal. It has no handwritten signature line.
- The active membership agreement record currently identifies version 1.0 and `membership-agreement.pdf`.
- The application currently displays a separate December 20 agreement copy and saves application initials, a typed or drawn signature, and document identifiers.
- Member portal signing currently records a signed flag and date on the profile, not the agreement version or actual typed/drawn signature.
- The signature-certificate generator currently selects the active agreement when generating a certificate. That must change so a later document does not appear to be the one previously accepted.
- Existing commitment calculations account for actual frozen days. Monthly dues and the Annual Club Fee have separate billing dates; neither alone identifies the annual membership term renewal for every member.

## Pending owner choice
At annual renewal, choose whether an unsigned agreement stops facility access while leaving the portal available for signing, or is flagged for the owner to handle without automatic access changes. Neither choice changes Stripe charges automatically. Do not implement a billing hold, cancellation, or new payment rule without explicit approval.

## Implementation order

### 1. Preserve historical evidence before switching documents
- Keep every existing PDF, application acknowledgment, signed date, and signature record.
- Inventory the agreement copies and signing paths, including historical applications, member portal acceptance, and application approval/activation.
- Associate historical acceptance with a specific old document only where the stored evidence establishes it. If the version cannot be confirmed, retain the original signed flag/date and label the document version as unverified rather than manufacturing proof.
- Preserve the December 20 application agreement separately from the older member agreement.
- Store the uploaded PDF unchanged as a new immutable version with a file hash and introduction timestamp. Do not overwrite an old file or rewrite the uploaded agreement.

### 2. Apply the new agreement to every new member
- Use the uploaded version for the invited application’s document viewer and downloads, and for new-member portal signing.
- Require initials and a typed full-name or drawn signature, with explicit electronic acceptance.
- Save the exact agreement version, document hash, signing method, signature, acknowledgment text, and server-generated signing time.
- Align the application’s brief commitment acknowledgment with the uploaded document’s distinction between an annual commitment and monthly installments, and its restriction on contractual voluntary early termination. Present the exact proposed acknowledgment for approval before using it.
- Preserve old pending applications, but require acceptance of the new agreement before a newly approved member activates. Do not retroactively mark an old application as having accepted it.
- Carry valid application acceptance into the linked member record through the verified approval path. Do not ask for a duplicate signature when the same person already accepted the required version and applicable terms.
- Enforce required acceptance in the authoritative activation path, not just by hiding a button.
- Leave invitation-only access, the liability waiver, prices, and membership approval decisions unchanged.

### 3. Require signing at existing members’ annual renewal
- Establish the next annual membership term renewal from verified membership term records, including the existing freeze-extension rules; do not treat every monthly bill or Annual Club Fee payment as a new membership year.
- If a member’s renewal cannot be determined reliably, flag it for staff verification rather than guess.
- Show a renewal signing notice in the member portal before renewal, with the new document and saved initials/signature collection.
- Record acceptance against the member, version, and applicable renewal term. Preserve the old acceptance as history.
- Apply the owner’s selected unsigned-renewal behavior on the due date. Keep the portal reachable so the member can sign. Keep frozen and past-due restrictions independent; signing never clears those restrictions.
- Do not silently replace the member’s historical “signed” record or automatically change Stripe subscriptions, billing dates, payments, or cancellation status.

### 4. Make records clear for staff and members
- Show agreement history with version, document link, acceptance date, signing method, and signature where one was actually collected.
- Distinguish “Previous agreement on file,” “New agreement required at renewal,” “New agreement signed,” and “Renewal agreement overdue.”
- Add a staff filter for renewals requiring signatures, with the verified due date.
- Make certificates and document downloads use the acceptance record’s version, not the latest active document. Historical records lacking a captured signature must not claim to contain one.
- Preserve access restrictions: members see only their own records; authorized staff see the records needed for their role.

### 5. Renewal communication and follow-up
- Include tracked renewal-signing communication and a follow-up design; show proposed wording and timing to the owner before enabling sends.
- Keep new messages off until the owner approves them. Stop follow-up once the applicable acceptance is recorded.
- Use the existing consent-aware text path and branded email delivery. Use self-removing one-time timers rather than a new polling job for follow-up.
- Do not enable the separately disabled annual-dues reminders as a side effect.

### 6. Verify without changing client records or sending client tests
- Isolated tests: historical records survive, unverified history stays unverified, new applications capture the exact new version, activation refuses missing required acceptance, and repeat signing cannot overwrite history.
- Test annual renewals separately from monthly dues and Annual Club Fee dates, including frozen members and uncertain historical dates.
- Test the selected unsigned-renewal behavior and signing recovery without altering frozen/past-due protections or charging anyone.
- Test authorization, concurrent signing, application-to-member linking, and certificates using the accepted version after a later agreement is introduced.
- Check the invited application, member signing screen, and staff history on desktop and phone using isolated fixtures. No production client submissions, charges, or reminder messages as tests.

## Technical details
- Add immutable agreement-version metadata and append-only membership-agreement acceptance records in Lovable Cloud. Store member/account or application identity, agreement version/hash, typed or drawn signature, initials, server signing time, source, and applicable term.
- Preserve existing profile flags for compatibility and historical evidence; replace membership agreement completeness checks with a shared version-aware status rule across the application, portal, staff lists, onboarding, and activation paths.
- Add owner-only/staff-appropriate access policies and authenticated signing functions that verify the signer’s linked identity and the required version. Do not grant acceptance from email matches alone.
- Update application-signing validation so document/version fields come from the required agreement rather than a hard-coded December 20 filename. Preserve previous application versions on resubmission.
- Update the certificate generator to resolve the requested acceptance record and its immutable document. Do not fabricate a past signature or version.
- Implement schema additions through migrations and keep all legacy data and files intact.

## Document scope
Use the uploaded PDF as supplied. This work manages acceptance and recordkeeping; it does not certify legal enforceability or silently revise its clauses. The PDF’s “twelve consecutive months” wording and freeze policy should be reviewed against the owner’s existing rule that actual frozen time extends the commitment. No operational freeze rule will be changed as part of the document switch.
