# Replace the walkthrough line in the application thank-you email

## What changes
In the email applicants get right after applying, this sentence is removed:

> If your application is approved, we'll reach out to schedule a private walkthrough so you can experience the club before your membership begins.

It is replaced with:

> Storm was built for people who take their health seriously and want a place that meets them there. Thank you for considering it as part of your life.

The rest of the email stays exactly as it is: greeting, the 24–48 hour line, the three buttons and the sign-off.

## What does not change
- The Apply page itself still mentions the walkthrough in three places. Those stay unless you say otherwise.
- No emails are re-sent to people who already applied.

## Technical details
- Edit the application-received template in `supabase/functions/send-email/index.ts` (around line 271), keeping "You'll hear from us within 24–48 hours." and swapping only the walkthrough sentence. Update the plain-text version too if one exists.
- Redeploy `send-email`, then send one test copy to the owner's own email only.
