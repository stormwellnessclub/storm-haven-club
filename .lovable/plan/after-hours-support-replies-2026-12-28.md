# After-hours support replies

## Approved wording

Use this exact message for the automatic notice and Afifa’s reply, without a personal greeting or additional front desk description:

> Thank you for contacting Storm Wellness Club. You’ve reached us after hours. Your message will be addressed when we reopen.
>
> For any billing or membership questions or inquiries, please email admin@stormwellnessclub.com.

## Hours

Use America/Detroit time and the club’s published regular hours:
- Monday–Thursday: 6:30 AM–11:00 PM.
- Friday: 6:30 AM–8:00 PM.
- Saturday–Sunday: 8:00 AM–7:00 PM.

Holiday hours override regular hours:
- December 24, 2026: 9:00 AM–1:00 PM.
- December 25, 2026: closed all day.
- December 31, 2026: 8:00 AM–4:00 PM.
- January 1, 2027: 9:00 AM–7:00 PM.

Opening time is within hours; closing time begins after-hours. Preserve date-specific holiday records for historical checks rather than relying on the list filtered for display.

## Implementation order

1. Add an event-driven after-hours acknowledgement for new incoming general Support messages. Cover messages created in the member/non-member Support pages and incoming email replies saved to those support conversations. Do not configure an unrelated external mailbox or change concierge, class support or other messaging categories.
2. Evaluate the saved incoming message’s timestamp against regular and holiday hours. Save the approved acknowledgement in the same conversation and send its email notification through the existing app-email sending infrastructure. Identify it as an automatic reply without adding unapproved text to the body or addressing the recipient personally.
3. Prevent duplicates and reply loops: one acknowledgement per conversation per closed period; staff replies and automatic acknowledgements never trigger another acknowledgement. Keep general conversations available for staff review; do not automatically resolve them.
4. Recheck Afifa Seblini’s open “Membership” conversation and any replies added since this review. Send exactly one approved reply to that existing conversation and her recorded address, afifa.seblini@gmail.com. Check for an already-sent identical acknowledgement before sending.
5. After the reply is saved and the email service confirms acceptance, mark only Afifa’s conversation resolved. If saving or sending fails, leave it unresolved and report the failure. Do not mistake email-service acceptance for proof that she read it.
6. Verify the saved reply, sending result and resolved status. Exercise automatic timing with isolated test data, never by sending test messages to real clients. Check weekday/weekend opening and closing boundaries, all four holidays, duplicate incoming events, repeated messages in the same closed period and staff replies.

## Technical details

- Support currently uses `email_conversations` and `email_messages`; the member and non-member pages insert incoming messages, while `receive-email` saves email replies to the same message table.
- Use a server-side message event so closing the page cannot skip the acknowledgement. Use a durable event claim and send identity to make retries safe; no polling job or recurring reminders.
- Read the current email sender and supported template setup before wiring the automatic email. Preserve existing suppression, audit and tracking protections. Use an impersonal rendering of the approved body, not a personalized staff greeting.
- Reuse the staff-authorized reply/status actions for Afifa where appropriate, with verified staff authorization. Do not bypass roles or extend client write permissions to staff replies.
- Add only the persistence needed for automatic acknowledgement claims and retry state. Verify relevant grants, policies and server authentication before enabling it.
- Share the holiday source with the existing notices and footer, while keeping server timing independent of browser timezone and expired-display filtering.

## Boundaries

No changes to Afifa’s membership, billing, automatic renewal, card or facility access. “Resolved” applies only to this support conversation. Preserve existing messages and other support behavior. No additional follow-up messages or new wording are authorized. Report what is live versus anything awaiting website publication.
