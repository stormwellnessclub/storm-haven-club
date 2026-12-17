# Finish the spa ads (massage first) and lift the spa in Google

Nothing is switched on, spent or published by this plan until you approve each step marked "your approval".

## What I found today

- **The spa campaign is an empty shell.** "Storm – Spa (premium)" exists on Facebook/Instagram, paused, $10 a day, with an audience but no ads inside it. Nothing has ever been spent.
- **It is aimed at the wrong result.** The campaign is set to chase "purchases", but a spa booking is reported to Facebook as a "scheduled appointment". Left as is, the ads would learn from class-pass and café payments, not spa bookings.
- **Spa bookings are only reported from the visitor's browser.** Classes also have a second, more reliable report from our side; the spa does not.
- **The audience has no massage interest.** It lists Sauna, Day spa and Facial, women 25–55, in 16 towns. Dearborn, Dearborn Heights and Westland are in the classes audience but missing from the spa one.
- **No Instagram account showed up for the ad account.** The Facebook Page is ready; Instagram needs a check before I promise ads there. There is also a separate "AELLA" Facebook Page available.
- **Live spa menu:** Massage (5 treatments, $155–$225), Facials (8, request-only), Body Wraps (8), Aella Sculpt, Recovery (red light, cryo, saunas, stretching). Body Rituals are still "Coming Soon", so they stay out of the ads.

## Part 1: Spa ads on Facebook and Instagram

### How the ads are split

```text
Storm – Spa
├── Massage (most of the budget)
│     3 ads → opens the Massage page
└── Rest of Spa Aella
      Facials        1 ad → Facials page (request an appointment)
      Body Wraps     1 ad → Body Wraps page
      Aella Sculpt   1 ad → Aella Sculpt page
      Recovery       1 ad → Recovery page
```

Massage gets its own group so it is guaranteed the larger share, instead of leaving the split to Facebook.

### Steps

1. **Fix what the ads count.** Make spa bookings count as the result this campaign chases, add the second report from our side (as classes have), and keep your rule: Facebook and Google only ever hear "Spa treatment" and the amount, never the treatment name, and never a phone number. Facial requests are counted separately as requests, not bookings.
2. **Check Facebook's advertising rules for body treatments** (wraps, Aella Sculpt) before any wording or picture is prepared for them, and keep those ads to what the rules allow.
3. **Pictures: your real photos only.** I will show you which existing photos I propose for each ad (massage hands-at-rest, sauna door, facial close-ups, salt room, red light). If a treatment has no real photo that fits, I will ask you for one rather than use anything computer-made. No words or captions are added on the pictures.
4. **Wording: yours.** I will draft each ad's text only from sentences already on your approved Spa Aella pages and your brand rules, and show you every line. *Your approval needed* before anything is loaded.
5. **Audience.** Add massage to the interests, add the three missing towns, keep women 25–55 unless you want it changed. *Your approval needed.*
6. **Instagram.** Confirm which Instagram account the ads appear from, and whether spa ads should show as "Storm Wellness Club" or "AELLA". If Instagram cannot be linked from here, I will tell you exactly what to click in Meta.
7. **Build everything paused and show you previews** of each ad as it will look in the feed and in Stories.
8. **Test a real spa booking path** from each ad's page (using a test path, no real charge) and confirm the booking is counted. I will tell you which results were tests.
9. **Switch on.** *Your approval needed*, on a card that shows the exact daily amount.

### Budget

The campaign is currently set to $10 a day (about $300 a month). Split across two groups that is thin. My recommendation is $20 a day (about $600 a month): $13 massage, $7 the rest. If you prefer to stay at $10 a day, I would run massage only at first and add the others once bookings come in. You confirm the amount on the approval card; nothing is spent before that.

### Tracking and follow-up (built in from the start)

- Every ad link carries a label, so Campaign Studio results and the revenue report can show bookings that came from each ad.
- People who start a spa booking and stop are already recorded under "Unfinished checkouts". Those reminders are still off because they are waiting for your wording; I will ask you for the spa wording as part of this work so follow-up starts with the ads.
- One week after launch I report: spend, bookings, cost per booking, and which ad earned them.

## Part 2: Ranking higher in Google for the spa

Ads do not raise your normal Google ranking; these steps do.

1. **Pull the real searches** people use to find the spa and massage pages over the last three months, and where each one ranks.
2. **Massage page first.** Check what Google is shown for the page's title and description on the live site, then propose changes built from your existing approved copy. The visible page wording changes only with your approval.
3. **Each massage treatment page:** confirm Google has it listed, that it links to and from the Massage page, and that price, length and booking details are readable by Google.
4. **Your Google Business Profile** (the box and map listing). This has the biggest effect on "massage near me" searches. I will give you a short checklist: spa categories, each treatment listed as a service, booking link to the Spa page, spa hours (Mon–Sat 10–7), and real treatment photos. I cannot edit the profile from here, so this part is yours or needs you to connect it.
5. **Reviews.** Your neutral review requests after completed visits keep running; I will check that spa visits are included.
6. **Report back** with the before numbers so we can compare in a month.

## Technical details

- Meta: campaign `120252130991190429`, ad set `120252130991270429` (OFFSITE_CONVERSIONS, `custom_event_type: PURCHASE`, pixel `1655394859325871`). `trackSpaBooked` in `src/lib/classAdEvents.ts` fires `Schedule` with no server copy.
- Goal wiring options, to settle after checking Meta's supported event mappings: (a) keep `Schedule` and point the ad sets at it, or (b) a custom conversion scoped to `content_category = Spa`. Whichever is chosen, browser and server sends share event name and id (`spa-booking-<appointment id>`).
- Add `spa_booking` to `meta-conversions` (`kind`, appointment id, value from the appointment row, `buildMetaUserData` unchanged, no phone, fixed `content_name: "Spa treatment"`), consent-gated as today. Add a test beside `userData.test.ts` and extend `classAdEvents.test.ts`.
- Facial requests: `Lead` event on a submitted request, no treatment name.
- Ads land on category pages (`/spa/massage`, `/spa/facials`, `/spa/body-wraps`, `/spa/aella-sculpt`, `/spa/recovery`), not on treatment pages whose address names a health-related treatment.
- Two ad sets under the existing campaign with per-ad-set budgets; all objects created PAUSED via the Meta request tool; images uploaded unchanged; `conversion_domain: stormwellnessclub.com`; UTM labels on every link.
- Instagram: read `connected_instagram_accounts` and the Page's `page_backed_instagram_accounts` before choosing an identity.
- Save the campaign brief and chosen photos to Files as one collection.
- SEO: Search Console for queries/pages; verify prerendered `<title>` and meta description for `/spa/massage` in the built HTML; no hidden text added.

## Optional ideas (not included unless you say so)

- A Google search ad for massage, alongside the classes ad, for people already searching "massage Livonia".
- A separate ad group for men, since the current audience is women only.
