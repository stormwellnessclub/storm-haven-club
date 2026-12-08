# Send The 2027 Blueprint to the imported email list

## What we found
- The imported marketing contact list has 3,418 contacts.
- 3,137 of them can still get email (they didn't unsubscribe or opt out).
- About 2,273 of those are new people. The other ~864 already have an account here, so most of them probably got the first send.
- 1,797 agreed to get texts and have a phone number.

## What we'll do
1. Build one Campaign Studio campaign for this list, using the same approved Blueprint email and flyer, updated to **Friday, December 18, 5:30–7:30 PM**, $70 members / $95 non-members.
2. Remove anyone who already got the Blueprint email or text in the members or non-members sends, so no one gets it twice.
3. Leave out anyone who unsubscribed or opted out.
4. Send you a test email and text first. Nothing goes to the list until you say yes.
5. After you approve, send the email, then texts only to people who agreed to get them.
6. Report back how many were sent, skipped and failed.

## Technical details
- Audience source: `marketing_contacts` where `unsubscribed_at is null` and email opt-in isn't false; dedupe lowercase emails against the recipients of campaigns `b6a099f0…` and `8eeaa25b…`.
- Email via `_shared/marketingEmail.ts` with one-click unsubscribe; texts through `send-sms` (consent-checked, account opt-out wins), no bypassConsent.
- Texts to imported contacts use phone_sms_consent / opted_in_sms.
