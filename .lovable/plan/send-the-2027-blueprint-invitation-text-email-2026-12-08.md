# Send The 2027 Blueprint invitation (text + email)

You approved the test email and test text. Once this plan is approved, I'll send both for real.

## Who gets it
- Members: active, past-due and frozen members (cancelled members left out), each email address only once.
- Non-members: people with non-member accounts or imported contacts on file, each email address only once.
- Anyone who is on both lists gets it only once.

## What goes out
- Email: the same as the test, with the "[TEST]" label taken off the subject. The 2027 Vision Board picture runs full width at the top, then the invitation, the date (Sat Dec 19, 5:30–7:30 PM), the prices ($70 members, $95 non-members and guests), the "Reserve your place" button, and the required unsubscribe link. People who unsubscribed are skipped.
- Text: the same words, picture and booking link as the test. It only goes to people who agreed to get texts. Anyone who opted out is skipped.

## After sending
- I'll tell you how many emails were delivered, and how many texts were delivered, failed or skipped, with names for any that failed.
- No other records, bookings or charges change.

## Technical details
- Send through Campaign Studio (`campaign-studio`), using the campaign draft built for the tests. Email goes through `_shared/marketingEmail.ts`. Texts go through `send-sms` with consent checks and without `bypassConsent`.
- Recipients come from a snapshot of user IDs plus phone-only imported contacts, with lowercase emails de-duplicated and the lists paginated past 1,000.
