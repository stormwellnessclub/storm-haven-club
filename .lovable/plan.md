# Email Maryam Hachem her membership change confirmation

Send one email to Maryam Hachem (maryamhkarout@gmail.com) confirming her move from Diamond to Silver. Nothing else about her membership changes, and she gets no text.

## What the email will say

From: Storm Wellness Club <membership@stormwellnessclub.com>
Subject: Your membership change is confirmed

> Hi Maryam,
>
> This confirms your membership change from Diamond to Silver, starting with your next billing date, December 9, 2026.
>
> Your monthly dues on December 9 will be $200, and they'll stay at that amount each month after. There's no charge today.
>
> You'll keep your Diamond benefits until December 9. From then on, your membership will include Silver benefits.
>
> If you have any questions, just reply to this email or stop by the front desk.
>
> Warmly,
> The Storm Wellness Club Team

## Steps

1. Send a test copy to the owner first so you can see it in an inbox.
2. After you say it looks right, send it to Maryam.
3. Add an internal note on her profile saying the confirmation was sent.

## Technical details

- Send through the existing `send-email` function as a one-off service message to a person on record (not a marketing campaign), using the club's standard email layout.
- Logged in `email_audit_log`; no billing, Stripe or membership record changes.
