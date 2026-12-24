# Send the Christmas gift-card email tonight

## What goes out
- The approved email, exactly as previewed: subject "A thoughtful gift, still in time for Christmas", the gift-card button to stormwellnessclub.com/shop#gift-cards, and "Christmas Eve pickup: Thursday, December 24, 9 AM–1 PM."
- Email only. No texts.
- Audience: active and frozen members, non-members with an account, and the email list. Cancelled members are only included if they are on one of the non-member lists.

## What I checked just now
- The draft is still a draft: nothing sent, nothing scheduled, no earlier sends recorded for it.
- It carries a working unsubscribe link, so the system will allow it to send.
- People currently on the do-not-email list: 70 unsubscribed, 317 opted out (this includes bounced and spam-reported addresses), 2 blocked. The send skips every one of them, whichever list they are on.
- Roughly 131 members, 917 non-member accounts and 3,147 email-list contacts are eligible before duplicates are merged.

## Steps
1. Double-check unsubscribes right before sending: build the exact recipient list, compare it against the do-not-email list by lowercase email, and confirm zero overlap. Also confirm people who unsubscribed from an account (not only from the imported list) are on that list. If any overlap shows up, stop and tell you rather than send.
2. Send once from Campaign Studio using Sahar Durant's administrator account, as with the massage confirmations. The preview account is not staff and cannot send.
3. The send runs in rounds because of the list size; keep it going until every eligible person is handled. People already sent are never sent twice.
4. Confirm the result: sent, skipped (unsubscribed) and failed counts, and that no unsubscribed address appears among the sent ones.
5. Tracking: each email carries its own open marker and tracked button, so Campaign Studio shows opens, clicks and gift-card purchases per person. I will confirm the first opens and clicks are being recorded and that the tracked button still lands on the gift-card page.

## Not included
- No follow-up email or text. Follow-up wording for unfinished gift-card purchases is still blank and stays off until you approve wording.
- No pickup message after 1 PM on December 24.
- Failed addresses are reported to you, not retried automatically.

## Technical details
- Campaign `8dfb4627-c900-4f9e-8988-f909a1f0e72b`, audience `all_accounts_and_contacts`, `send_email` true, `send_sms` false.
- `campaign-studio` action `send` (staff-gated) claims the draft, then `runCampaign` skips `loadSuppressedEmails` (unsubscribed, `opted_in_email = false`, `blocked_persons`), adds `addCampaignTracking` and one-click unsubscribe headers, and logs each recipient in `email_audit_log` as `campaign_<id>`.
- Verification reads `email_audit_log`, `marketing_email_events` and the campaign `stats`.
