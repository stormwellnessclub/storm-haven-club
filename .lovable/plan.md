# Remove the walkthrough line from the application thank-you email

## What changes
In the email applicants get right after applying, this sentence is deleted, with nothing added in its place:

> If your application is approved, we'll reach out to schedule a private walkthrough so you can experience the club before your membership begins.

The email will read: "You'll hear from us within 24–48 hours." followed by the three buttons and the sign-off, all unchanged.

## What does not change
- The Apply page still mentions the walkthrough in three places. Those stay unless you say otherwise.
- No emails are re-sent to people who already applied.

## Technical details
- Edit the application-received template in `supabase/functions/send-email/index.ts` (around line 271): keep "You'll hear from us within 24–48 hours." and remove only the walkthrough sentence (plain-text version too, if present).
- Redeploy `send-email`, then send one test copy to the owner's own email only.
