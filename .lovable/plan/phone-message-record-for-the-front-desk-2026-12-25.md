# Phone message record for the front desk

## What you will get

A "Phone Messages" sheet in the Front Desk Portal, built from page 3 of your Phone Etiquette document. Staff fill one out for every call that cannot be resolved on the spot. Each one is saved permanently and appears in both the Front Desk Portal and the admin area.

## The sheet (your exact fields)

- Date / time (filled in automatically, Michigan time, adjustable if the call was earlier)
- Staff name (typed by the person taking the call, since the front desk login is shared)
- Caller name
- Callback number
- Email (if relevant)
- Department / person requested
- Reason for call / exact request
- Requested timing / urgency
- Routed to / time
- Action taken / follow-up (if confirmed)
- Status, one of: Message forwarded, Transferred, Resolved, Follow-up pending

Staff name, caller name, and reason for call are required; a callback number is required unless the call is marked Resolved or Transferred.

A short reminder under the notes box, taken from your document: "Document facts, not impressions. Do not record payment card details in call notes."

## Front Desk Portal

- New "Phone Messages" tab beside Duties & Operations.
- "New phone message" form at the top, the list of saved messages underneath, newest first.
- Follow-up pending messages are shown first and clearly marked, with a count on the tab.
- Staff can open a message to add the routing, action taken, and change its status. Each update records who made it (typed name) and when. The original message is never overwritten or deleted.
- Search by caller name or phone number, and filter by status.
- A "Phone etiquette" link opens your three-page training document for reference.

## Admin

- New "Phone Messages" screen in the admin sidebar under operations, for admins and managers.
- Same list with every message from every day, search, status and date filters, and the full update history of each message.
- Admins can update status and add follow-up notes the same way.
- Pending follow-up count shown on the admin dashboard.

## What will not change

- No texts or emails are sent to callers or staff from this sheet.
- Nothing is deleted; no existing front desk screens change.

## Technical details

- One additive migration: `phone_messages` (the fields above, status, submitting account, timestamps) and `phone_message_updates` (append-only history: status, routed to, action taken, staff name, time). Staff roles only via RLS with `has_any_role`; writes go through checked functions that require staff name and reject empty requests; no anonymous access; no delete.
- Realtime refresh so a message taken on one device shows on the others.
- New `src/components/phone-messages/` shared form and list, with `src/pages/frontdesk/PhoneMessages.tsx` and `src/pages/admin/PhoneMessages.tsx`; routes, Front Desk tab, admin sidebar entry and route permission for super_admin/admin/manager.
- Uploaded PDF stored as a staff-only reference file linked from the page.
- Tests for the required-field rules and the append-only history; browser check on desktop and phone.

## Optional ideas

- Text you at 313-286-5070 when a message is marked urgent (wording would need your approval first).
- Add unresolved phone messages to your morning digest.
