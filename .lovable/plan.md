# Send last-day Seasonal Edit promos now

Everything goes only to people who agreed to texts or emails. Anyone who opted out or unsubscribed is skipped.

## Sends
1. **Member text** (with picture): "Storm Wellness Club: Last day for The Seasonal Edit. Massage, training and classes: [link] Reply STOP to opt out." Goes to opted-in active members.
2. **Non-member text** (same wording and picture). Goes to non-members and recent clients who agreed to texts.
3. **Non-member email**, the one you got as a test: subject "The Seasonal Edit ends today", with the non-member flyer and one button to the page.
4. **Member email (new)**: the same email, but with the member flyer at the top. Goes to active members on the email list.

## Order
- Send all four right away, today. Texts go out gradually over about an hour so carriers don't block them.
- Then I report sent, delivered and failed counts for each.

## Technical details
- Send existing drafts 20add666 (member SMS), 82f34369 (non-member SMS), eec4b481 (non-member email) via Campaign Studio `send`.
- Host the member flyer as an asset, create a member email draft (audience active_members) with the same blocks, then send it.
- Read stats from marketing_campaigns after sending.
