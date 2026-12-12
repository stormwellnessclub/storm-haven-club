# Improve the Google class ad before it runs

## What the research shows (local Google data for your towns)
- "pilates near me": about 1,000 searches a month. Top-of-page bids run $1.40–$4.63.
- "reformer pilates": about 320 a month, $1.30–$4.41.
- "pilates studio": about 140 a month, $1.33–$4.27.
- "pilates class": about 110 a month, $1.59–$5.25.
- "spin class": about 70 a month, $2.64–$7.92.
- "luxury gym": about 10 a month, so too small to target on its own.
- A $4 cap is near the top of the local range for Pilates. It wins most Pilates auctions without overpaying. Spin and cycling cost more and would sometimes lose at $4.

## What's wrong with the current ad
- **Towns:** it only covers 7: Canton, Dearborn, Livonia, Northville, Novi, Plymouth and Farmington Hills. It's missing your premium core of Birmingham, Bloomfield Hills, Bloomfield Township, West Bloomfield, Franklin, Beverly Hills, Troy, Commerce, Royal Oak and Rochester Hills.
- **Bidding:** it's set to "get bookings", but Google has no booking history from this account yet, so it barely enters auctions. That's why it has 0 views.
- **Google's recommendations:** a new account has no optimization score yet. The only recommendation is showing on "search partner" sites. I'd decline it, because those sites are lower quality and don't fit a premium brand.

## Changes (all at once, only after you approve)
1. Match the towns to the Facebook plan. Add the 10 premium towns, keep the 6 current ones, and swap the broader Dearborn for the same Dearborn, Dearborn Heights and Westland set used for classes. Show only to people who are in these towns, not people just "interested" in them.
2. Switch to "get clicks" with a $4.50 cap. That covers almost all Pilates searches; spin searches win when they can.
3. Add search words with real local demand: "pilates studio", "pilates class", "reformer pilates near me" and "pilates reformer classes".
4. Block bargain hunters: "cheap", "deals", "classpass", "for sale" and "price" searches, plus "club pilates" (a competitor brand, low match).
5. Keep the $15 daily budget, the wording and the December 31 end date.
6. Decline the search partner recommendation.
7. Check in 48 hours. Once bookings start coming in, move back to "get bookings".

## Technical details
- Campaign 24623285912: TARGET_SPEND with cpcBidCeilingMicros 4,500,000. geoTargetTypeSetting positive PRESENCE.
- Add location criteria for the new geo targets (resolved via geo_target_constant search). Remove Dearborn 1019244 only if it's replaced by the same set; otherwise keep it.
- Add PHRASE keywords and campaign negative keywords (BROAD) in one mutate batch.
- Dismiss the SEARCH_PARTNERS_OPT_IN recommendation.
