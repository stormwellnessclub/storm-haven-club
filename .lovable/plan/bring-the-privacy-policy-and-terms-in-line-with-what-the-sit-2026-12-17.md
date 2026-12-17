# Bring the Privacy Policy and Terms in line with what the site actually does

## What I checked

I read both pages in full, the site's tracking code, the cookie banner, and the rules Google, Meta and the texting carriers publish for businesses that use their tools. I am not a lawyer, so a Michigan attorney should read the final wording before it goes live.

## What the pages say today that is not accurate

1. The Privacy Policy says Meta is told about a booking "never with your name, email or phone". In fact, for class bookings and class-pass purchases the site sends Meta a scrambled (hashed) copy of the person's email and phone, plus their internet address, browser type and Meta's own cookie IDs.
2. It says only class bookings and class-pass purchases are reported. In fact spa bookings (with the treatment name), café orders, gift card purchases, membership applications and personal training requests are reported to Meta and/or Google too.
3. It does not mention that marketing emails record opens and link clicks, or that text links record taps.
4. It does not mention the site's own visitor statistics (provided by Lovable), Google Fonts, or the AI services behind workout recommendations.
5. It lists Resend only for "transactional" email; marketing email goes through it too.
6. The Terms and Conditions say nothing about cookies, analytics or advertising tracking, and have no "Last Updated" date.
7. A hidden Meta tracking image at the bottom of the site loads for visitors with scripts turned off, without checking their cookie choice.

## What the rules require (from the sources themselves)

- Google Analytics terms: the site must post a privacy policy, give notice of cookies used to collect data, and "disclose the use of Google Analytics, and how it collects and processes data". No data that personally identifies someone may be sent to Analytics.
- Google Ads: the policy must describe how the site's data is used to advertise, that Google and others use cookies to show ads based on past visits, and how to opt out through Google's Ads Settings.
- Meta Business Tools Terms: a clear notice, linked from every page where the pixel runs, explaining that Meta and others collect information from the site to measure and target ads, how to opt out, and where. Contact details must be hashed. Health information must never be sent to Meta, including in event or item names.
- FTC: hashed email or phone is not anonymous, and a privacy promise that does not match practice is treated as deceptive. This is why item 1 above matters most.
- Texting carriers (CTIA rule your Twilio registration depends on): the policy must keep saying mobile information is not shared with third parties for marketing. That sentence cannot be softened without risking the texting registration.
- Michigan has no general consumer privacy law in force (Senate Bill 359 has not moved since June 2025), so nothing Michigan-specific is added.

## Two changes to the site itself, so the policy can be truthful

These are the only behaviour changes. Approving the plan approves them; tell me if you want either handled differently.

1. Stop sending the phone number to Meta. The carrier rule requires the "no sharing of mobile information" promise to stay, so the practice has to change, not the promise. The scrambled email stays and is disclosed.
2. Stop sending spa treatment names to Meta and Google. Names such as prenatal or lymphatic treatments can count as health information, which Meta's terms forbid. Spa bookings will be reported only as "Spa treatment" with the amount.

Also: remove the hidden Meta image in item 7, so nothing reaches Meta before the cookie choice allows it.

## Privacy Policy changes

Only facts about this site and sentences the rules above require. Nothing else is added, and nothing existing is removed except the inaccurate sentences listed above. The texting sections (4 and 4a) stay word for word.

- Section 2 (what we collect): add email opens and link clicks, text link taps, and Meta/Google cookie identifiers; correct "Google Analytics in aggregate" to describe what it records.
- Section 3 (how we use it): add measuring advertising and measuring email and text results.
- Section 4 (who receives it): correct each entry to what it really does; describe Meta accurately (booking or purchase, amount, order reference, scrambled email and account reference, internet address, browser, Meta cookie IDs; Meta uses it to measure and to choose who sees our ads); add Lovable visitor statistics, Google Fonts and the AI services; fix the Resend description.
- Section 14 (cookies and tracking): rewrite to list every tracked action (class bookings, class passes, spa bookings, café orders, gift cards, membership applications, training requests); name Google Analytics, Google Ads and Meta with links to Google's "How Google uses information from sites that use our services", Google Ads Settings and Meta's ad settings; replace the false "never your name, email or phone" sentence.
- Site visitor statistics: no cookies, nothing stored on the device, no internet addresses kept, visitors not identified; records pages, referrer, country, browser, device, time on page, speed, errors, clicks and booking-step events; detailed data 90 days, daily summaries one year; "Lovable collects this data for us" with a link to Lovable's privacy policy.
- When it records: "Where we ask first, we record clicks and other actions only after you accept. Elsewhere, we record them until you say no. If your browser sends a Global Privacy Control signal, we never record them." "Your choice is saved in your browser for 6 months after you reject and 12 months after you accept." "We count basic visit statistics for every visitor, whatever you choose on our cookie banner: pages visited, time on page, page speed and errors. This uses no cookies and doesn't identify you."
- Hosting cookie: "Our hosting provider sets one strictly necessary cookie. It makes sure every page you load comes from the same version of the site. It holds no information about you and expires within 7 days."
- Update the "Last Updated" date.

## Terms and Conditions changes

- Add one short section, "Website Tracking, Cookies and Advertising", stating that the website uses cookies and similar tools from Google and Meta for analytics and advertising measurement, that choices are made through Cookie settings, and that the Privacy Policy governs the details (with a link).
- Add a "Last Updated" date.
- Section 8a (texting) and every other section stay word for word.

## Your approval before anything is public

1. I make the three site changes and draft the new wording.
2. I give you both pages as a review document with every changed sentence marked, old next to new.
3. Nothing is published until you approve the wording. I recommend your attorney reads the same document.

## How I will check it

- A test that a class booking sent to Meta contains no phone number, and that a spa booking sends no treatment name to Meta or Google.
- Open the live-style preview with advertising rejected and confirm nothing is sent to Meta or Google Ads.
- Read each sentence of the new policy against the code one more time, so every statement is something the site does today.

## Still to confirm while building

- Exactly which member details the AI workout feature sends to the AI services; the policy will describe only what I find.
- Whether Clover (register sales) receives any customer details; it is listed only if it does.

## Technical details

- `supabase/functions/meta-conversions/index.ts`: drop `ph` from `user_data`; keep `em`, `external_id`, `fbp`, `fbc`, IP and user agent.
- `src/lib/classAdEvents.ts` `trackSpaBooked`: send fixed `content_name: "Spa treatment"` to Meta; drop `service_name`/`item_name`/`service_category` from the Google events.
- `index.html`: remove the `<noscript>` Meta pixel image.
- `src/pages/Privacy.tsx`, `src/pages/Terms.tsx`: copy changes only; keep section anchors (`#sms`) and numbering used by Twilio.
- Cookie banner region note: the Google defaults list names Quebec only, while the banner and Lovable statistics treat all of Canada as ask-first; the policy keeps saying "Canada".
- Add tests beside `src/lib/classAdEvents.test.ts` and a Deno test for `meta-conversions`.
- Update the saved cookie/consent memory with the two new rules (no phone to Meta, no treatment names to ad platforms).
