# Getting the most from the newly connected ad tools

## What is connected
Google Ads (running "Storm first class bookings"), Google Business Profile, Google Search Console, plus new: Meta (Facebook/Instagram) Ads, TikTok, Google Analytics, Semrush, Perplexity.

## Steps, in order
1. Check each new tool works: read the Meta ad account, Pixel and payment setup; read Google Analytics traffic and whether bookings/purchases are counted; confirm TikTok account access. Read-only, nothing changes.
2. Tracking first: add the Meta Pixel (and TikTok pixel if wanted) for class bookings and Discovery Pass purchases, behind the existing cookie banner, so every channel reports real buyers, not just clicks.
3. Meta (Instagram/Facebook) December test: Discovery Pass "3 classes for $75" for new customers, ~25-mile area around Livonia, landing on /schedule, real club photos only (no AI/stock), brand voice rules, never "free"/"sale". Proposed ~$15/day through Dec 31. Created paused; switched on only after your approval of wording, photos and budget.
4. Google Business Profile: post the Discovery Pass and the holiday classes (Dec 31 Spin-Down, Sculpt Finale); review hours.
5. Semrush + Search Console: find which local searches competitors win that we don't; feed the best ones into Google Ads keywords and page wording.
6. One combined weekly report (Google Ads, Meta, Analytics): spend, clicks, bookings, cost per new customer, and what to change.
7. TikTok: hold until Meta shows results; organic posts can come first.

## Needs your answer
- Budget for Meta in December (default ~$15/day).
- Which photos to use for Instagram/Facebook ads.

## Technical details
Meta via meta_ads connector (Marketing API) and Pixel/CAPI per ad-tracking skill, gated by the existing consent banner; GA4 read via API key connector; all campaigns created PAUSED, enabled only after owner approval.
