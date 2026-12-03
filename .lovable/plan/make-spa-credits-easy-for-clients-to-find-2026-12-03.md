# Make spa credits easy for clients to find

## Problem
Rayann Haidar's $156.40 spa credit (code STORM-8298-041E, from her cancelled Nov 25 Lymph & Flow massage) exists and is active. She was emailed the code on Dec 2. But her portal has no menu link to the page where it is listed, and that page treats it like a gift card she bought for someone else. Her saved credit also has a blank email.

## Changes
1. Add a "Spa credit" card to the client dashboard. It shows any active spa credit with its balance and code, plus a "Book with this credit" button.
2. List spa credits separately on the portal gift cards page, under "Your spa credit", not with gift cards sent to others. Add a link to this page in the portal menu.
3. Fill in the missing email on spa credits created from cancellations, including Rayann's, so staff searches find them.

## Technical details
- `finish_spa_cancellation_settlement` looks up the profile with `p.id = a.user_id`. Change it to `p.user_id`, then backfill `recipient_email`/`recipient_name` on existing credit cards with an empty email.
- New hook reads `get_my_gift_cards()` and filters rows where `service_label = 'Spa credit'`. The dashboard card and the gift cards page section both use it.
- No charges, no messages to clients.
