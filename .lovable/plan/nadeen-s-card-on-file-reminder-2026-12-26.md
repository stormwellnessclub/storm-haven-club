# Nadeen’s card-on-file reminder

## Approved request

Send Nadeen Aoun one email and one text at **10:00 AM America/Detroit on December 26, 2026** (15:00 UTC).

Use the approved wording for both:

> Hi Nadeen, please add a card on file for your personal training payments using the secure link below. Thank you, Storm Wellness Club.

Include a secure card-only link for Stripe customer `cus_V1u1ZZZtNAWmlI`. The email subject will be “Add a card on file — Storm Wellness Club.”

## Execution

1. Recheck the recipient and text consent, and check for any existing duplicate reminder.
2. Verify that the existing card-only link action saves a card to the specified customer without collecting payment or restarting subscriptions. Create that link only if this is confirmed.
3. Verify an existing one-time sending option can deliver the exact approved email and text at the requested time, with normal consent checks and delivery records. Use it without changing code or deploying functions. If the existing options cannot do this safely, stop and explain the limitation rather than adding a new sender or using a repeating job.
4. Schedule each message once. Read back the recipient, scheduled time, wording and saved delivery identifiers before reporting that scheduling succeeded.

## Restrictions

Do not charge Nadeen, restart her training plan, restart membership dues or the annual fee, send before 10:00 AM, run a client test, change code, deploy, or add unapproved follow-up messages.

## Verification

Report whether each message is scheduled, not delivered. Delivery must only be reported after provider confirmation. Nothing remains running in the agent session; any scheduled send must be held by an existing supported service.
