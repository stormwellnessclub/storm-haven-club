# Annual-renewal agreement delivery and preserved history

## Required outcome
At an existing member’s annual membership renewal, send a Storm-branded email linking directly to the updated contract in the member portal, where they review and sign it. Do not send the previously proposed 30-day and 7-day advance emails.

The previous agreement remains on file. Signing the updated agreement adds a separate dated record; it never replaces or deletes the old agreement or acceptance evidence. The uploaded new agreement continues to apply to all new members.

## Confirmed current state
- The member portal already offers the updated agreement, initials, typed or drawn signature, and agreement history.
- The current portal notice begins up to 30 days before renewal.
- Agreement versions and new acceptance records retain the document, signing date and captured signature independently.
- Some historical records contain only a signed flag and date, without a captured signature or verified document version. Preserve those facts and label them accurately rather than claiming evidence that was never recorded.
- Renewal email delivery is not enabled; the earlier email proposal used advance reminders.

## Changes
1. Make the existing-member renewal notice appear at the verified annual renewal date rather than 30 days early. Keep new-member initial signing separate.
2. Send one renewal-date email to each eligible unsigned member, linking to the authenticated portal agreement screen. Deduplicate delivery per member, agreement version and annual renewal. Recheck signature and eligibility immediately before sending; no tests to clients.
3. Keep both old and new agreements visible in agreement history, with their own acceptance details. Add an explicit statement in the renewal email that the previous agreement remains on file.
4. Keep missing-signature alerts for the owner. Missing renewal signatures do not automatically change access, charges or membership status. Uncertain renewal dates go to owner review rather than guessed-date delivery.
5. Track delivery, signing-page visits and actual acceptance separately. Stop any pending signing outreach after acceptance. Do not introduce advance emails, additional reminder sends or texts without approval.

## Renewal email wording for approval
Subject: Membership Agreement for Your Annual Renewal

Dear [First name],

Your Storm Wellness Club membership is due for annual renewal on [renewal date]. Please review and sign the updated Membership Agreement in your member portal.

Your previous agreement will remain on file. Your newly signed agreement will be saved separately in your agreement history.

Button: Review and Sign Agreement

The Storm Wellness Club Team
https://stormwellnessclub.com

This email was sent from a no-reply address. Please send replies to admin@stormwellnessclub.com.

Use the club’s existing branded email presentation and contact footer. Approval of this plan approves this wording and renewal-date delivery, not additional reminders.

## Technical details
- Use existing immutable membership_agreement_versions and append-only membership_agreement_acceptances; never alter historical evidence.
- Reuse the verified annual-term date calculation, including actual freeze extensions, rather than treating every monthly dues charge as annual renewal.
- Use authenticated portal access and existing checked email delivery; deduplicate sends and track outcomes.
- Use self-removing one-time timers authenticated with the vault-held internal task token, not a new polling job. Re-arm when the verified renewal date changes.
- Add only the delivery tracking state needed for this workflow after inspecting existing shared tracking facilities.

## Verification
Test renewal-day versus advance-day visibility, duplicate delivery refusal, already-signed suppression, uncertain dates, actual freeze extensions, and preserved old/new acceptance records. Check member signing and owner history on desktop and phone using isolated records; do not modify roles, charge anyone or send client messages as tests.
