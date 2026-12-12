# Facebook and Instagram: fix booking tracking, then the December ad

Setup (owner-approved): ad account "Storm Wellness Club" (ending 1221), pixel ending 5871, page "Storm Wellness Club".

## What I found
- The website already uses the pixel ending 5871 and already has code that tells Facebook about class bookings, class pass and Discovery Pass purchases, gift cards and membership applications.
- That booking and purchase code was only added on Dec 8 and reached the live website when it was published on Dec 11. So the "0 bookings in 7 days" mostly covers days before it was live.
- It only reports bookings made by the visitor on the website, in their own browser. Bookings made by the front desk or staff are never sent. Ad blockers and iPhone privacy settings also stop some reports.

## Steps
1. **Check the live site, without booking anything real.** Open the published website in a test browser, accept the cookie banner, and confirm the pixel loads and is ready to send booking and purchase events. Read Facebook's event counts again for Dec 11 onward and compare them with the real online bookings and Discovery Pass purchases from those days.
2. **Back up the browser reports with server reports.** When an online booking or purchase is saved, the club's system also sends the same event directly to Facebook (Conversions API), with the same event number so Facebook counts it once. Only the website visitor's own online bookings and purchases are sent, never front desk or staff bookings, and only when the visitor allowed advertising cookies. No names are sent in plain text; email and phone are scrambled the way Facebook requires.
3. **Save the setup** (account, page, pixel) so ads use them.
4. **Build the December ad, paused.** Discovery Pass (3 classes for $75, first-timers), about $15 a day through Dec 31, about 25 miles around Livonia, sends people to the schedule page, your real club photos, brand voice, never "free" or "sale". Optimized for Discovery Pass purchases.
5. **You approve before any money is spent.** Facebook shows an approval card; nothing runs until you approve it. After that I check the ad was accepted and report results.

## Not changing
- Your old "Sahar Durant" boost account and your Instagram boosts.
- Google Ads, which keeps running as is.
- No messages to anyone, no real test purchases.

## Waiting on you
- Which photos to use in the ad (or I'll pick from the club photos already on the website and show them to you first).

## Technical details
- Browser events: `src/lib/metaPixel.ts`, `src/lib/classAdEvents.ts` (Schedule, Purchase with eventID = booking id / payment intent id).
- Add a Conversions API sender in an edge function using the linked Meta connection, called after the booking RPC and class-pass fulfillment succeed for self-serve web purchases, with matching `event_id`, consent flag passed from the client, hashed em/ph, `action_source: website`, `event_source_url`.
- Verify with Meta Test Events code before enabling for live traffic.
