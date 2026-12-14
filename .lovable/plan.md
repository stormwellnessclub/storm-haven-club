# The 2027 Blueprint — test, then schedule for 8 AM

## Why they were drafts
Drafts hold the email and text without sending anything, so you could approve them first. Nothing has gone out.

## Steps
1. Send one test email to storm@stormwellnessclub.com and one test text to your own phone on file (your admin account). Subject gets "[TEST]". Nobody else receives anything.
2. You check both on your phone.
3. After you confirm the tests look right, schedule all three drafts (Members, Non-member accounts, Imported contacts) for Tuesday, December 15, 2026 at 8:00 AM Detroit time.
4. At 8 AM they go out once to everyone who agreed to marketing messages; opt-outs and blocked people are left off, and duplicate emails/phones get only one copy.

## Technical details
- Test via Campaign Studio's test send (email to caller's inbox, SMS to caller's own phone via send-sms); no bypassConsent.
- Scheduling: set scheduled_at = 2026-12-15 13:00:00+00 and status scheduled on the three `the-2027-blueprint` campaigns; Campaign Studio's self-removing one-time timer fires the send. No polling.
- Verify afterward that the three rows show scheduled and the timer exists.
