# Membership Agreement: stop mentioning earlier agreements, and show exactly how signing is asked for

## Your direct answers

**Why the "previous agreement" wording is there.** On December 21 the instruction I had saved was to keep the old agreement on file next to the newly signed one and explain that to the member. That is what produced the lines in your screenshot. You are right that the Membership Agreement replaces anything earlier, so that wording will come out.

**How members are asked to sign today.** There is no separate "please sign" email and no text. It is done in these places only:

1. **Activation email** (the "Send Activation Email" button in your screenshot). It is the only email that mentions signing. The exact lines in it:
   - "Go to the Waivers tab and sign any required waivers"
   - "Sign your Membership Agreement (also in the Waivers tab)"
   - Button: "Complete Your Setup"
2. **Top of the member's account, every screen, until signed.** A box that reads:
   - "Membership Agreement required"
   - Buttons: "Review and sign Membership Agreement" and "Open Membership Agreement"
3. **Waivers & Agreements screen in the member's account**, where the signing actually happens, in this order:
   - "Open Membership Agreement" (opens your document)
   - Membership Agreement initials
   - Annual commitment initials
   - Tick box: "I have reviewed the Membership Agreement and affirmatively accept it electronically."
   - Your five-paragraph twelve-month commitment acknowledgment, with its own tick box
   - Signature, typed or drawn
   - Button: "Sign Membership Agreement"
4. **Staff side.** At check-in (Admin and Front Desk) staff see "Needs to sign Membership Agreement — Ask them to sign in to their account on their phone. The Membership Agreement is the first thing on their dashboard." This is for staff only; the member does not see it.

Existing members at annual renewal get the same box (item 2) worded "Membership Agreement required at renewal". No email goes out for that either.

## What I will change

**Member's account (Waivers & Agreements)**
- Remove "Agreement history" and the sentence "Your previous agreement remains on file. Your signed Membership Agreement is saved separately in your agreement history."
- Remove "No previous agreement acceptance recorded."
- After signing, the member sees only: "Membership Agreement signed", the date, their signature and initials, and "Open Membership Agreement".
- Earlier agreements are no longer listed to the member.

**Staff member profile (the card in your screenshot)**
- Title becomes "Membership Agreement".
- Shows only the status ("Membership Agreement required" or "Membership Agreement signed") and, once signed, the date, signature and initials.
- Remove the "Agreement history" heading and both "previous agreement" sentences. Earlier signed agreements move into the closed "Records on file" section described below.
- The status "Previous agreement on file" is replaced with "Membership Agreement required".

**Old agreements stay as your digital record.** Every earlier signed agreement stays saved exactly as it is, untouched, until you tell me otherwise, and through the whole transition while each member moves to the Membership Agreement at their own annual renewal date. Nothing is deleted or altered. Staff can still open each member's earlier signed agreement:
- on the member's profile, in a plain closed section labelled "Records on file" (staff only, no sentence about it, never shown to the member), and
- in Signature Certificates in Admin.

**Not changed:** the agreement document, initials, the commitment acknowledgment, signatures, check-in alerts, activation, billing. No emails or texts are sent.

## After the change
I will show you phone screenshots of each place a member is asked to sign (the account box, the signing screen before and after signing) and the staff profile card, using a practice member so no real record is touched.

## One thing for you to decide later
Your message was cut off after "or you're putting a…". If you want the way members are asked to sign changed (for example a dedicated email, or a different place in their account), tell me and I will add it; any new wording will wait for your approval.

## Technical details
- `src/components/member/MembershipAgreementPanel.tsx`: replace `AgreementHistory` with a current-agreement-only record (filter `history` to `version_id === current.id`); retitle `MembershipAgreementHistory` card.
- `src/lib/membershipAgreement.ts`: `agreementStatusLabel` no longer returns "Previous agreement on file"; update its test.
- No database or function changes; `membership_agreement_acceptances` rows untouched. Staff card keeps older-version rows inside a collapsed "Records on file" disclosure; member view filters them out.
- Renewal signing stays per member, keyed to each member's own annual term date (`due_on`), not one club-wide date.
