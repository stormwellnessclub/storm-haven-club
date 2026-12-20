# Invitation emails and tracking for membership requests

## Where things stand today

- The application page is kept. It is already locked: without a private invite link it shows "Membership by Invitation" and the Request an Invitation form, and an application sent without a valid link is refused.
- Each request is saved in Applications → Membership invitations with name, contact, tier, referral, note and a status: Interested, Access granted, Applied.
- Granting access only copies the private link for you to send yourself. Nothing is emailed, and nothing records whether the person opened the link or started the application.
- Each link works for one person and stops working once they submit their application.
- Requests currently sit as a tab inside the Applications screen, next to submitted applications. That is the part you found confusing.

## What will change

0. **A separate screen for requests.** Invitation requests move out of the Applications screen into their own screen, **Membership Invitation Requests**, with its own entry in the left menu under Membership Management and a count of new requests beside it. The Applications screen goes back to showing only submitted applications. No requests are lost in the move. Everything below happens on the new screen.
1. **Send the invitation by email.** Each person on the list gets a "Send invitation" button. It grants access and emails them a Storm-branded invitation with a button to their private application link. The existing "Copy link" stays for when you prefer to text or send it yourself.
2. **Track each invitation.** The list will show, per person:
   - when the invitation was sent and by whom
   - whether the email was delivered
   - when they first opened their link
   - when they submitted their application, with a shortcut to that application
3. **Clearer statuses and filters.** Requested, Invited, Link opened, Applied, and Not invited (a quiet "pass" you can mark, with no message sent to the person). Filter by status, plus counts at the top.
4. **Staff notes.** A private note on each request for your review (for example "confirmed referral with Sarah").
5. **Resend and withdraw.** Resend the same invitation, or remove access so the link stops working.
6. **Automatic follow-up.** If an invited person has not applied, one reminder email goes out after 5 days, then stops. It uses a one-time timer, not constant checking. It stays switched off until you approve its wording.
7. **Link the application back.** When an invited person applies, their application shows "Invited from request" with who they named as their referral on the request.

## Wording that needs your approval

Nothing is sent until you approve or replace this.

Invitation email
- Subject: Your Invitation to Apply — Storm Wellness Club
- Body: "Dear [First name], Thank you for your interest in Storm Wellness Club. Following a review of your request, we are pleased to extend a personal invitation to complete our formal membership application. This link is private to you. An invitation to apply does not guarantee membership approval. Each application is considered individually."
- Button: Complete Your Application
- Footer: the standard Storm footer with phone, address and website; sent from the no-reply address with replies directed to admin@stormwellnessclub.com.

Reminder email (after 5 days, once)
- Subject: Your Invitation to Apply Is Waiting
- Body: "Dear [First name], Your personal invitation to complete the Storm Wellness Club membership application is still open. An invitation to apply does not guarantee membership approval."
- Button: Complete Your Application

## Checks before finishing

- Send an invitation to a test request at your own address only, never to a real person on the list.
- Confirm the link opens the application, the open and the submission are recorded, and a removed link stops working.
- Confirm the page stays locked with no link or a made-up link.
- Check the list on desktop and phone.

## Technical details

- Migration on `membership_interest`: add `invite_sent_at`, `invite_sent_by`, `invite_email_status`, `invite_opened_at`, `reminder_sent_at`, `declined_at`, `application_id`; extend status values with `declined`. Additive only.
- `membership_application_access` records the first open (`invite_opened_at`) when a valid token is presented; it stays the single gate used by `Apply.tsx`.
- `enforce_membership_applications_open` also stores the new application's id on the request (via an AFTER INSERT step, since the id is only final then).
- New staff-only edge function action (admin, super_admin, manager) that grants access, renders the invitation with the shared brand renderer, sends through the existing `send-email` path to the address on the request only, and logs to `email_audit_log`. Transactional, so no marketing unsubscribe; sender `no-reply@`, reply-to `admin@`.
- Reminder: a self-removing one-time timer armed at send time, with a vault-held token; it re-checks status, token and the on/off setting before sending, and sends at most once.
- `MembershipInterestTab.tsx`: Send invitation, Resend, Copy link, Remove access, Not invited, status filter, tracking columns, staff notes, follow-up switch.
- New page `src/pages/admin/MembershipInvitationRequests.tsx` at `/admin/membership-invitations` (route in `App.tsx`, same roles as `/admin/applications` in `permissions.ts`, sidebar item with new-request badge in `AdminSidebar.tsx`), rendering the existing list component. Remove the tab and its badge from `Applications.tsx`; an old `?tab=` link for it redirects to the new page.
- `Applications.tsx`: show the linked request on the application detail.
- Tests: status and gate rules in `membershipInterest.test.ts` (invite opens the form, removed or used link does not, reminder skipped once applied).

## Optional ideas

- Have invite links expire after a set number of days.
- Reword the site's "Apply for Membership" buttons to "Request an Invitation".
- Also text the invitation link, for people with texting consent.
