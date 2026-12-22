# Test spa messages with the owner’s account

## Goal
Send one clearly labelled test email and one test text only to the verified owner’s account, then report what each result actually proves. Do not add status displays or retry controls in this task.

## Confirmed destination
- Account email: storm@stormwellnessclub.com.
- The account’s saved phone ends in 5070 and has text consent enabled.

## Steps
1. Verify the signed-in account and its permission to use the existing senders. If the session cannot authorize the test, stop and explain what the owner needs to do; do not bypass permissions.
2. Send one spa-confirmation email to the owner’s email using clearly labelled TEST details stating that no appointment exists. Include the facial-intake section using the existing bookings page, without inventing an appointment or intake identifier.
3. Send one clearly labelled test text to the owner’s saved phone using the existing test-message template and normal consent checks. Use a unique test identifier to avoid duplicate sends.
4. Inspect both sender responses, including returned errors rather than treating a successful request as successful delivery. Check available message records and delivery reports for these exact sends.
5. Report email and text separately: failed or withheld with the reason, accepted but delivery unconfirmed, or delivered when supported by a delivery report. Ask the owner to confirm receipt in her inbox and on her phone.

## Safeguards
- No client messages, production reminders, appointments, requests, charges, card changes, or scheduled follow-ups.
- Only the normal records of these two explicitly authorized test messages may be created.
- No changes to the website or existing templates.
- A successful owner-only test does not prove every client message succeeds or fix the misleading “Client notified” badge.

## Technical details
- Use existing send-email and send-sms functions through authorized app access.
- The existing spa booking helper ignores individual send results and the request’s notified_at field is not delivery evidence.
- Inspect email_audit_log and sms_messages for the test, using returned provider identifiers where available. Do not claim delivery from an audit status of sent alone.
- The current general email sender does not populate provider_message_id in its audit insertion, although the email webhook looks up that field; if delivery cannot be correlated, report that limitation rather than altering the sender during this test.
