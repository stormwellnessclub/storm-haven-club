# Booking conversion roadmap

## Spa $50 cancellation policy (December 31)
- [x] Enforce 24/8/2-hour windows and $50 cancellation/no-show fee, excluding Red Light and ice bed; preserve free early choices and staff review.
- [x] Offer $50 appointment hold or full payment; subtract collected hold once at checkout; preserve vouchers and series.
- [x] Add approved booking/confirmation notices and shared staff decision controls.
- [x] Exercise boundaries, money, coverage and client/staff screens without real charges or messages.

- Verified 43 rule/database/capture tests, 35 existing checkout/series tests and 40 edge tests; simulated client/staff and guest/signed-in booking screens passed. No real payments/messages. Single Sculpt payment/zone/visit choices also verified in a blocked-payment browser check. Frontend needs publishing; Cloud rules/functions are deployed. Interrupted settlement resume remains a separate known limitation; historical skipped 0204 warning unchanged.

## Front Desk register items and pictures (December 31)
- [x] Add Menu & Items within the Front Desk shell using the existing menu editor; keep Admin and Storm Shop permissions unchanged.
- [x] Seven price-access tests pass. Real Front Desk item and image save/reload and phone form verified; practice item removed. Fixed the item/add-on price guard in 0324; no real items, orders, payments or messages changed. New screen needs publishing. Historical 0204 skip warning unchanged, not reapplied.
- [ ] Remove three tiny practice picture uploads (7d6c0aa9-07e2-4f57-82cc-30a04fa760a8.png, dff216df-7e69-4565-86b8-8e9434294c31.png, b35363c7-6e55-4e40-8098-00fbeba579ff.png) from cafe-menu-images: storage delete tools unavailable; restored owner account has no delete permission. No pictures attached to real items.

## PT booking merged-account visibility (December 31)
- [x] Exclude retained merged accounts from primary/additional PT booking search, PT global search, People and register customer selection; preserve history and payments.
- [x] Six visibility tests pass; isolated browser verifies primary/additional PT search, canonical pass lookup, PT global search and People. Register filtering checked in code, not exercised in browser. No bookings, charges or messages. Publish needed.

## Waitlist card retries (December 31)
- [x] Preserve failed/refunded attempts and allow a new staff-requested attempt after a settled failure, rechecking seats and eligibility; unresolved payments retain the existing attempt. Applied 0321 and verified the live function and partial unique index.
- [x] Verify missing-card/decline/refund retries, duplicate prevention and latest-attempt staff display. Isolated database/payment tests and the real Front Desk page with simulated failure then success pass; all browser payments, writes and messages intercepted. Screen update needs publishing; retry rules are already live.
- Migration tool warned that unrelated historical entry 0204 was previously skipped; not reapplied or modified in this request.

## Therapist booking texts (December 19)
- [x] Add own-booking texts with treatment, duration, date/time only, using the existing club texting service; six isolated tests pass and the deployed no-send check selects Teresa for the 90-minute Fire & Ice booking. No production test texts.
- [x] Owner chose therapist request texts only after staff assignment. New requests stay unassigned; staff assignment retains qualification/availability checks and the existing own-therapist text path. 22 isolated assignment/notification tests pass; deployed rule verified and preview build OK. No production test messages; live staff assignment/text delivery was intentionally not exercised.

## Jenna phone-update confirmation (December 19)
- [ ] Send the approved one-time text and email. Both were refused before sending because the requester-matched app account has no staff role; waiting for the owner to sign into the preview with her staff-enabled admin account. Do not grant roles, impersonate another staff account or bypass consent.

## December Google Search test (class bookings)
- [x] Google Ads goals "Class booking" and "Class pass purchase" created; site reports them after a booking/pass purchase.
- [x] Regional cookie banner (owner choice) gates Google Ads and Meta in strict-privacy regions; Cookie settings link in footer; privacy policy updated.
- [ ] Owner publishes so the tag is live (needed before launch).
- [ ] Owner approves final ad wording and budget card; create campaign, end date Dec 31.
- [x] Reopen the Discovery Pass ($75, 3 classes, first-time class guests only) through Dec 31 and show it on the class schedule page the ads open; signed-out view checked on desktop/phone. Owner publishes to show it live.
- [x] Add the Discovery Pass to the ad wording (saved in the ad plan).
- [ ] After publishing, create the Google Search campaign (owner approves the Google card).
- [ ] Mid-December and post-Dec 31 review; plan January.

## December 31 Mat Sculpt finale
- [x] Add Storm's one-time 11 AM Mat Sculpt class using its existing 50-minute length, 10 spots and Aerobics Studio, with the owner's year-end copy; saved schedule/session verified and no overlapping class or PT appointment found.
- [x] Give only this class a festive jade-and-champagne theme; preserve the cycling finale and other classes.
- [x] Verify saved class, public booking/details and phone/desktop appearance without booking clients or sending messages; six tests pass, full copy and correct 11 AM/Storm/December 31 booking entry checked, no browser errors, preview build OK. Publish needed for new title/colors on live website.

## December 31 cycling class
- [x] Apply the owner's Final Spin-Down title and full description only to the December 31 session, including its booking details.
- [x] Verify the isolated New Year's Eve card on desktop and phone and test that other sessions remain unchanged; four tests pass, live public card/details show the full owner copy and exactly one themed session, with no browser errors or client records changed.

## Society nonfiction choices and restrained colors
- [x] Keep reading-topic choices with Other recommendations; exclude fiction from new selections without changing historical records. Eight isolated preference/signup tests pass.
- [x] Replace the burgundy-dominant Society background with neutral ink; desktop/402px phone form and isolated member selection/save/read-back checked. No live records or messages changed.

## Higher Self Society simple next-round signup
- [x] Reopen January round member sign-ups without reopening December RSVPs; live January event is open and selection pending.
- [x] Remove active voting and voting wording; keep optional recommendations, original book list and historical vote records.
- [x] Verify 21 isolated rule tests and desktop/mobile page; signed-in practice signup saves without a recommendation and reads back using isolated responses, with no live client records/messages. Owner's real account has no membership, so live member submission was not performed.

## Reception RSVP list upfront
- [x] Place today's event RSVP list first on Reception and keep names/check-in visible without opening the event.
- [x] Existing attendance tests: 14 pass, preview build OK, no live records changed. Live reception visual check remains unavailable because the restored owner session reaches reception's separate sign-in screen.

## December 3 front desk gathering check-in
- [x] Show today's Higher Self Society gathering even after RSVPs close, using Detroit dates.
- [x] Add staff-only check-in to the shared RSVP roster without changing replies, memberships or sending messages.
- [x] Verify visibility and isolated check-in/undo without altering client attendance: 14 tests pass; desktop/phone controls checked with simulated data. Live staff screen verification unavailable because owner's preview account has no staff roles; no roles or client records changed.

## Nov 28 Twilio reactivation campaign
- [x] Verify owner-only text through Campaign Studio and receive delivered status; no clients contacted.
- [x] Correct double-counted full website links; four tests pass and deployed campaign preview reports no issues.
- [x] Prepare new Seasonal Edit text draft for members and recent clients; saved draft opens in staff Campaign Studio, unscheduled. Client sending waits for owner wording/time approval.

## Nov 28 Society Round 1 correction
- [x] Add Ayah Abouarabi to the Round 1 member roster without messages; saved account-linked row verified, Aya remains in Round 1 and Keziah retains only her event reservation.
- [x] Count event reservations as Going on the shared attendance lists, preserving explicit RSVP answers; eight isolated tests pass and saved records confirm 13 going, 1 maybe. Build OK. Staff-page visual verification unavailable because the owner's signed-in account is refused by the existing staff gate; live site needs publishing.

## Nov 27 hidden PT hours and final Society RSVP
- [x] Respect hidden recurring and extra PT hours in client time lists and server request checks, retaining staff access; 11 isolated tests pass and live client reads omit Storm's hidden Nov 27 1 PM hour.
- [x] Email the six non-confirmed Dec 3 Society attendees, excluding Aya C. and everyone already confirmed; six sends logged as sent.
- [x] Close Society replies Nov 28 at 11:59 PM Detroit while keeping the gathering and closed reply notice visible; deadline tests pass and the gathering remains visible.

## Same-day PT openings (Nov 24)
- [x] Include today in all-trainer and single-trainer open-time lists; allow same-day requests, changes and waitlists, rejecting elapsed starts and retaining staff confirmation/conflict checks.
- [x] Verify 30 isolated tests and signed-in live reads: 5 same-day Semi-Private slots and 5 One-on-One slots, no elapsed starts. Read member/non-member, public inquiry, staff booking/reschedule/confirm/alternate, calendars/mobile, recurring hours/blocks, waitlists and background paths; no additional tomorrow cutoffs found. No client records, appointments, payments or notifications changed. Owner portal visual check stops at existing required-phone prompt; no phone data invented or saved.

## Connected Seasonal Edit campaign (Nov 24–30)
- [x] Build December offer picker and interactive gift reveal with existing checkout links; desktop/phone and reduced motion checked. Recipient email reveal link prepared for release with the website; static email fallback preserves all details.
- [x] Prepare 23 seven-day audience-specific email/text drafts in Campaign Studio and a connected campaign calendar; all read back as drafts, nothing newly sent or scheduled.
- [x] Add engaged/recent-client and clicked-not-purchased audiences, retaining consent and suppression rules; verified 79 recent non-members and zero tracked engaged/interest contacts currently. No historical opens invented.
- [x] Verify offer journeys, draft saving, consent-safe segmentation, and results links without client contact or charges; real administrator calendar/editor/audiences/Results checked, public gift handoff checked; 28 isolated tests passed across campaign/access/email/tracking/member-price suites.
- [ ] Configure separate verified marketing sender — blocked until domain verification can be completed.
- [ ] Scheduling/replacing 9 AM texts waits for explicit go-ahead; preserve existing scheduled sends meanwhile.

- [x] Extend staff commitment dates by merged actual frozen days; Deana's April 12, 2027 date and 5 months/9 days verified with isolated rendered data. Historical freezes included without changing membership end/cancellation dates.
- [x] Audit ended-freeze billing: no overdue active freezes November 3; Ayana Silmi ends November 4 and remains paused; Deana, Susu and Nahla have resumed Stripe dues (Nahla past due). Deploy shared verified retry-safe scheduled/early restart and atomic completion; 19 isolated tests pass, no test charges/messages.
- [ ] Verify tomorrow's actual Ayana restart and live staff commitment screen; blocked until November 4 billing run and staff-capable preview access. Current owner test session receives Access Denied; authorized deployed audit also returns 401.

- [x] Add therapist Block Time/edit/remove controls in Therapist Schedule; Teresa November 6, 10:30 AM–12:30 PM saved with “Facial Training with French Company.” Busy slots and date-locked booking triggers prevent overlaps. Six isolated database tests pass; schedule note and form verified with isolated staff-page data. Live staff flow unavailable to preview account; no test bookings or notifications sent.

- [x] Include PT visits in check-in list, dashboard, history and daily report as a separate PT category, including members. Seven counting tests pass; isolated admin filter shows 14 PT rows. Live data confirms 14 arrivals November 2; live staff verification unavailable because the preview account lacks staff roles. No live visits changed.

- [x] Automated Google review requests: new completed non-member classes, member/non-member spa and staff-completed guest visits; 24h SMS/48h email minimum, 15/day daytime slots 48 minutes apart, 90-day person cooldown, consent and manual reviewer suppression. Google connection verified with 44 reviews. Isolated database tests and checklist save/read-back checked; live staff page verification unavailable because preview account lacks staff permissions. No live client messages or visits used in tests.

- [x] Add Jennie R and two one-time Cycle classes November 5 at 6 PM and November 7 at 1 PM; both verified on public schedule, 50 minutes and 10 riders, no invitations sent.

- [x] Identify Rhylie's $293.83 ten-class pack and add actual catalog/inline item names to all one-time stripe-payment Checkout Sessions; four isolated tests pass and function deployed, with no live purchases, messages or historical payment edits.

- [x] Restrict book club next-round self-signups to members through the shared member form and database policies; remove public name collection, preserve approved guests, verify signed-out page and three eligibility tests without live registrations or messages.

- [x] Book Fatine Anani’s requested October 30 seaweed wrap, 10:30 AM, 90 minutes, $290 unpaid; correct launch-date trigger type comparison and send account/intake setup email and consent-checked text from authorized staff account.

- [x] Fix reproduced guest spa checkout authentication rejection; deployed, 12 tests passed, safe live invalid-date request now reaches date validation rather than expired-session rejection. Full paid booking intentionally untested; no charges/reservations/messages.
- [x] Guest spa checkout accepts Mother's Day vouchers and Storm gift cards (card charged only for the rest; $0 bookings just save the card). Live code checks verified; no real voucher, gift card or card used in testing.
- [x] Save wet spa/class-pack research as paused; resume only at the owner's explicit request

- [x] Suppress and verify all 17 requested addresses; deploy system unsubscribe links and consent gates for ten legacy blasts, with six isolated tests passing. Old email replies still reach admin; inbox reply ingestion is not configured. Live admin roster verification was unavailable (unauthorized).

- [x] Restore Jessica's paid October 4 childcare pass (16 sessions through November 4) and deploy corrected renewal detection; three tests pass and booking eligibility verified from saved data; staff screen check unavailable because the preview account lacks admin access

- [x] Correct cancelled-occurrence conflict warnings and refresh cancellation summaries; three tests pass and November 15 data checked; live admin screen verification blocked by test-session permissions

- [x] Extend public and portal schedule visibility through November 30, 2026; verified live week navigation, calendar selection and both Maya classes on November 30, six tests passing, no booking or record changes

- [x] Add and verify Maya’s November 1–30 class schedule: 42 sessions across 10 weekly slots, Aerobics Studio, capacity 8, 50-minute sessions, no December recurrence; first November week verified on public schedule

- [x] Guest spa booking: choose time, enter contact/consent, inline card checkout and optional account setup
- [x] Post-booking service-specific intake and waiver without losing the reservation
- [x] Verify safely without real bookings, charges, or client messages — desktop/phone full guest journey with isolated payment/reservation responses; live invalid requests rejected; no real payment or account creation tested

- [x] Enable other active body wraps from October 29, preserving seaweed and keeping three inactive wraps hidden
- [x] Combine shorter/extended wrap choices and expand research-grounded benefits with references
- [x] Verify wrap choices and launch dates on phone and laptop without bookings or charges

- [x] Fix class-pass checkout return, booking crash, and pass selection; verified signed-in with real future class and simulated checkout/pass responses, no live payment or reservation

- [x] Spa "Book a Treatment" button scrolls to the menu
- [x] Sign-in returns clients to the treatment they picked and reopens booking
- [x] Sign-in from a class reopens that class's booking
- [x] Spa: show times before asking for waiver/card
- [x] Classes: buy a single class pass inside the booking window
- [x] Real /classes page (studios, what to expect, beginner FAQs)
- [x] Local search tags and business info for spa, massage and classes pages
- [x] Client PT requests: one-hour blocks from each trainer's start time, all trainers' open times shown together by day (no trainer filter); verified as Nadeen on phone, nothing sent
- [ ] Owner accounts see "requests aren't open" because they have no training on file — waiting on owner: allow owner/staff to try it, open to all members, or just reword
- [x] Restore automatic staff-booked PT confirmation email and consent-checked text; safe mocked tests only (no client messages or real bookings)

## Campaign Studio
- [x] Phase 1: one campaign list, brand-locked email builder, text + picture, phone/laptop preview, tests, scheduling, calendar of all scheduled sends (incl. older ones, with Stop)
- [x] Phase 2 (part): AI writer in brand voice, brand check, saved audiences (Higher Self Society roster / no RSVP / RSVP yes, members, non-members, email list)
- [ ] Phase 3: funnels (follow-up steps) and opens/clicks/bookings results
- [ ] Phase 4: retire older one-off send panels once each is moved over

- [ ] Gusto direct send — waiting on Gusto developer app credentials from owner (CSV export works now)
- [ ] Enter spa commission % and PT per-session rates on Payroll page

## Classes booking overhaul
- [x] Phase 1a: signed-out Book stays in the booking window (inline account/sign-in), no-pass step without membership pitch, auto-reserve after pass purchase, funnel events
- [ ] Phase 1b: end-to-end paid test with a Stripe test card (needs test-mode checkout)
- [ ] Phase 2: schedule rows/filters redesign
- [ ] Phase 3: Classes page, class pages, Help me choose, first-visit guide, catalog cleanup (needs third-studio name from owner)
- [ ] Phase 4: admin funnel report + message delivery audit

- [x] Café page: no story sections; straight to menu, menu cards cleaner (no numbering/mono clutter)

## Spa Aella — Aella Body Lab (Aella Sculpt)
- [x] Spa preview: Aella Body Lab tab + chapter, Aella Sculpt Learn More page, booking steps preview, darkened owner photos (phone + laptop checked)
- [x] Aella Sculpt prices stored as staff-editable packages (Spa Management → Packages) and shown on the preview without sale styling; 8 price tests pass. Staff screen not opened: preview account lacks staff access
- [x] Aella Sculpt treatment zones: one required zone per appointment (7 owner zones), staff add/rename/turn off/reorder in Spa Management → Packages & Zones, zone saved on the appointment and shown on staff schedules; 7 zone tests pass. Staff screen not opened: preview account lacks staff access
- [x] Real booking on the preview (Teresa, Room 5, her current hours): Abdomen + Waist books online, other areas send requests; single or series bought with saved card; series sessions used/left/expiration on the booking page and client bookings page; staff purchase list, zone booking setting, staff booking with area. Checked up to payment without charging; payment step itself not run
- [x] Aella Sculpt forms: editable screening questions (staff editor in Packages & Zones), Health & Treatment Intake, Treatment Consent with signature + provider acknowledgement, optional photo consent; review rules checked in an undone practice run. Staff screens not opened: preview account lacks staff access
- [x] Aella Sculpt provider review: Clear / Required / Completed (cleared or not cleared, reason, who, when); status on staff schedule and client appointment; health answers only for spa providers + managers
- [x] Aella Sculpt preparation: short list + full page link on booking confirmation; full text in confirmation and reminder emails; preparation link on client appointment details. Emails not test-sent (no real appointment)
- [x] Progress tracking for providers on each Aella Sculpt appointment: date, area, treatment number, measurements (no weight) with change since first record, modalities, client response, provider notes, photos only with the client's yes; earlier visits listed. Providers/managers only; clients never see it
- [x] Replace the online seaweed wrap photo on the spa preview with the owner's own leaf photo
- [x] Member tier discount on Aella Sculpt single and series (Silver 5%, Gold 8%, Platinum 10%, Diamond 12%)
- [x] Aella Sculpt late cancel (within 24h) = $80 charged to card on file, treatment returns to series; no-show = full price, or series treatment used; staff charge/waive list in Packages & Zones
- [x] Aella Sculpt $80 late fee applies only when the client cancels; staff cancellations never add it (owner confirmed)
- [x] Launch: turn on public menu listing when the new spa page goes live

## Spa preview — owner review round (Nov 12)
- [x] New main hero photo + small Spa Aella logo (main spa page only)
- [x] "What do you need": massage card = owner's hands photo; recovery = sauna photo
- [x] Remove the made-up stones photo everywhere; fold Signature into its chapters so nothing appears out of nowhere
- [x] Show every length (60/90, 70/90, 75/90, 10/20) for massages, facials, wraps, recovery
- [x] Even out the dark-to-light skincare photo; darken Klytia marble photo
- [x] Move the three facial photos onto facial Learn More pages
- [x] Bottom "find your time" / Book a treatment buttons open booking instead of jumping to the top

## Julie & Cheryl — Sat Nov 14 massages
- [x] Move Julie's massage to 11:00 AM
- [x] Record Cheryl's phone agreement to texts
- [x] Connect both appointments to their accounts (fix Julie's email, attach Cheryl's saved card)
- [x] Send Cheryl confirmation + Julie time update (text + email), with intake form note, no card-on-file wording
- [x] Answer: why accounts show waiver unsigned (66 accounts have the second waiver record out of sync; fix awaits owner OK)

## Spa launch (Nov 13)
- [x] Make the new spa design the live Spa page (keeps booking, requests, reviews, gift cards/vouchers, member pricing, body roller; old design at /spa/classic; old preview links forward)
- [x] Launch Aella Sculpt publicly: abdomen bookable online, other zones by request, staff can book any zone
- [x] Fresh safety check, then publish (requested Nov 13)

## Client PT requests (Nov 15)
- [x] Clients can cancel or change a pending request
- [x] Clients can cancel a confirmed session (24-hour rule) from the PT page
- [x] Add to calendar for confirmed sessions
- [x] Pending requests show on the staff PT schedule under the trainer's name

## Personal Training page wording (Nov 19)
- [x] Owner's new value-first wording on the main Personal Training page (keep pricing chart and request form)

## Black Friday PT links (Nov 19)
- [x] Thin strip on top of every public page linking to Black Friday packages (hides when it ends)
- [x] Black Friday section near top of Personal Training page
- [x] Black Friday link in member portal and non-member portal
- [x] Remove the word "sale" from everything clients see for Black Friday (page, checkout, portal, drafts)
- [x] Switch strip, PT page section and portal cards to owner's "Seasonal Offering" wording
- [x] Switch top of Black Friday page to Seasonal Offering wording
- [x] Rename to 'The Seasonal Edit'; darken PT photos behind writing
- [x] Black Friday page: move Seasonal Edit writing off the photo into its own section
- [x] Black Friday page: 'Sign in or make an account to buy.'
- [x] PT payment plan: fee shown plainly as 'Payment processing fee'; confirm step before charge; success/failure result; remove per-month session breakdown display; show payments + due dates; answer expiration/tracking/Stripe-label questions
- [x] Admin-only: cancel future PT payment plan payments (e.g. cancel next 2)
- [x] Plan buyers get the full package at purchase (no per-payment session release); admin sees sessions used vs paid-for; failed PT payments tracked

## The Movement Edit (class offers)
- [x] Section on Seasonal Edit page with owner copy + photos
- [x] Checkout, eligibility, credits, day pass, staff tab
- [x] Member Movement Edit ($160) with guest class + café credit
- [ ] Owner switches offers on (Admin → Class Pass Pricing → The Seasonal Edit) and publishes

## Kids Care one-time passes (Nov 22)
- [x] New Kids Care purchases are one-time, named in Stripe, no auto-renew; ended-pass text/email/banner; child info kept
- [x] Stop auto-renew for Jessica Seagull and Nada Shatila (end of paid month)
- [x] Add missing November Kids Care passes for Jessica Seagull (2) and Nada Shatila (1)
- [ ] Turn on Stripe's "monthly payment went through" notice so renewals (Kids Care, PT plans) are added automatically — waiting on owner's answer
- [ ] Public Kids Care page says "4 sessions" but passes give 16 — waiting on owner to say which is right

## Seasonal Edit moving-card send (Nov 22)
- [x] Take "black-friday" web address off the moving card; send moving-card email + text to members and non-members now; moving-card email to the separate list
- [x] Texts to the separate list (~1,400 marked as agreeing) — owner said yes

## Fire & Ice body wrap (Nov 22)
- [x] Add "Fire & Ice — The Contrast Sculpt Ritual" ($325, 90 min) to the spa menu with Teresa, Room 6, bookable now
- [x] Its own treatment page with full description, benefits and questions (live after publish)

## Seasonal Edit massage gifts (Nov 22)
- [x] Massage gifts that pay for the whole massage: $120 60-min Signature/Deep Relief, $170 90-min, $180 90-min Sports/Lymph, $160 60-min Sports, $150 60-min Lymph
- [x] Prenatal gifts: $150 60-min, $195 90-min
- [x] Make Robert Coleman's $120 card cover a full 60-min Signature or Deep Relief, then resend his email

## Gift page & massage flyers (Nov 23)
- [x] Remove "each gift covers the full massage" from the 8 massage flyers (v2 saved)
- [x] Gift page: massages only at Seasonal Edit prices; chakra rituals and Recovery Day Pass removed
- [x] Storm Shop products restyled to match the gift cards
- [x] Class Seasonal Edit gifts on gift page + "Give as a gift" on Seasonal Edit page + redeem section
- [ ] Spa Seasonal Edit — waiting on owner prices and the wet spa decision for men

## Seasonal Edit round 3 — PT + massage text/email (Nov 23)
- [x] Show flyer previews (PT dark brown; massage dark brown chosen)
- [x] Write member + non-member texts and emails (6 drafts saved in Campaign Studio)
- [ ] Owner approves drafts + send time
- [x] Emails sent Nov 23 ~11:20 PM; texts scheduled Nov 24 9:00 AM Detroit
- [x] Class photos hidden on phones on Seasonal Edit (live after publish)
- [x] Move Tue Nov 24 Bootcamp 12:00 → 12:30 and text the 2 booked clients

## Marketing overhaul (owner feedback Nov 23)
- [x] Members only get member price on a massage for themselves (gift shop choice + checkout + redemption locked to buyer)
- [x] Spam causes found; 244 dead/spam-report addresses stopped; auto-stop on bounce/complaint; plain-text version added
- [ ] Separate marketing sender address — waiting on owner/domain manager
- [x] Campaign Studio → Results tab (delivered, bounced, spam, opens, clicks, who bought)
- [x] Research + 4 concepts + send plan written (.lovable/reviews/seasonal-edit-marketing-plan.md)
- [ ] Build the concepts the owner picks — waiting on owner's choice
- [x] Send plan Nov 24–30 proposed
- [ ] 9 AM round 3 texts: send or hold — waiting on owner

## PT packages Nov 25
- [x] Ammanee 80 Semi-Private paid in full
- [x] Elizabeth 80 Semi-Private 7 payments, starts Feb 1
- [x] Deferred PT first payment option; Linda (Jan 24) and Latife (Jun 1) plans

## Club-wide SMS opt-outs
- [x] Suppress carrier STOP refusals across every text path; preserve sent-message history and honor verified START.
- [x] Backfill 38 known carrier opt-outs, verify 15 isolated tests, deploy and show staff counts; signed-in admin Results reads 38 blocked and 0 inbound STOP replies.
- [ ] Twilio inbound configuration and full export require owner access/CSV; prepare support wording with verified facts.

## Teresa payroll confirmations Nov 26
- [x] Revise Nov 2–15 pay log to confirm Ebony attended and Nada cancelled without a charge; original appointment values preserved alongside owner corrections. PDF and workbook pages visually checked; provisional payout remains $674.45.
- [x] Finalize November 5 tips as owner-confirmed cash only; recorded card values preserved in notes, not paid again. Final v3 PDF/workbook checked; payout $674.45 plus $220 already-received cash tips separate.
- [x] Create separate simple Teresa-facing Nov 2–15 PDF/XLSX with service hours, treatment, client and tip type/amount; internal copies preserved. Both printouts checked, spreadsheet pagination and row alignment fixed, 17 formulas recalculated with zero errors.

## Staff Society and curated-event access
- [x] Grant Diala Kawar and Yassmena Dabaja account-linked participation access without administrative or pricing privileges.
- [x] Verify Society voting and curated-event eligibility without live votes, reservations or messages; 13 tests pass and Diala's signed-in ballot is enabled.
- [x] Fix check-in block for Nada Shatila & Jessica Dagenais (nightly sync picks wrong subscription); leave Siham Aoun (cancelled) as is

- Mariam Hammoud owner payoff: Stripe dues paused (void) for Jan–Jun 2027. Verify Jan 10 invoice voided ($0). Before Jul 13 2027 ask owner: resume billing or end. Receipt email (card ending 2863) sent Dec 11 2026; owner copy sent to storm@stormwellnessclub.com.

- Facebook/Instagram December Discovery Pass ad: setup saved (account 1221, page Storm Wellness Club, pixel 5871), server booking reports live; waiting on owner photo choice, then build paused and get approval.
- Meta premium ad sets: city + interest codes saved in /tmp/meta-targeting-ids.json; member audience waits on owner accepting Facebook customer-list terms; campaigns wait on special-category answer.

## The 2027 Blueprint approved flyer and promo previews
- [x] Owner approved version 2 flyers using her vision-board photos; preserve both earlier versions.
- [x] Save member, non-member account and imported-contact Campaign Studio drafts with the approved flyer; unscheduled, nothing sent.
- [x] Render the real email style, inspect full email and phone preview, and provide exact text for review.
- [ ] Send only after explicit owner approval of the email/text and send timing; honor consent, opt-outs and cross-audience deduplication.

## Holiday hours 2026–27
- [x] Show the four owner-provided special hours on the member dashboard and website footer, with Detroit-day expiry.
- [x] Verify footer appearance and Dec 26 / Jan 2 disappearance in the running app; five tests cover the shared dates and member notice, including disappearance while open. App checks pass.
- [ ] Live member dashboard visual check: restored owner sign-in did not reach the dashboard; no account or roles changed.

## Balgis gift-card account credit
- [x] Transfer the owner's requested $100 gift card into Balgis's linked account, preserving redemption history.
- [x] Verify account-credit loading, duplicate-load prevention, cross-account protection, capped reservations, release on checkout failure and fully covered hold completion: seven isolated tests pass; Balgis’s real $100 remains untouched.
- [ ] Full end-to-end paid class-pass fulfillment remains untested; no real checkout or purchase was created.
- [x] Send Balgis one $100-credit confirmation email and consent-checked text: email accepted by provider and logged sent; text confirmed delivered. Existing phone consent permitted the text; no consent settings changed.
- [ ] Complete Storm credit support in shop, PT, events and spa and staff checkout paths; original approved scope remains open.

## Higher Self Society February round
- [x] Open sign-up and voting for Thursday, February 11 (closes Saturday, January 9, 11:59 PM Michigan time): seven new books with cover, full title, author and pages, star on Storm's pick, nine earlier options in a drop-down, recommendations box, admin Round 3 tab. Closing-rule tests pass; signed-out phone check of the page passes.
- [ ] Eighth book: "Ask and It Is Given" was listed twice; waiting on the owner for the title meant as number 4, if any.
- [ ] A signed-in member casting a vote was not exercised in the live page (it would record a real vote).
- [x] Email, text and flyer inviting members to reply and vote for February: prepared (see below).
- [x] On-list members are asked "Are you joining the February round?" (Yes, I'm in / Not this round); admin Round 3 tab counts joining, not this round, maybe and no answer. Viewed signed in without clicking; no reply was recorded.
- [x] February round email, text and flyer saved and scheduled for 9:00 AM Dec 15 (Michigan time) to the Society list; send counts not yet available.
- [x] Society messages split (Dec 15): Round 2 January book + RSVP message scheduled 9:00 AM Dec 15; Round 3 "vote now open" message moved to 9:00 AM Dec 16. Send counts not yet available for either.

## Blueprint editorial event experience (December 15)
- [x] Preserve approved copy and rebuild only the existing Blueprint public page using approved assets and reference mood.
- [x] Feature Blueprint on /events until the actual end, and add event-specific crawlable HTML and sharing metadata; standalone render verified.
- [x] Guard included-seat reservations against paid events and email-only member matching; seven isolated tests pass without live reservations.
- [x] Verify desktop/mobile pages, date/prices/purchase preservation, and provide screenshots plus booking-path findings; checkout opened without payment, six paid tickets unchanged, preview checks pass.
- [ ] Blueprint cancellation-policy FAQ awaits the owner's exact policy; no policy invented. Publishing awaits owner action.

## Blueprint inspiration imagery correction
- [x] Replace reused Blueprint imagery with supplied quote and creative-table inspiration in an editorial chocolate-and-cream layout; keep all approved copy and reservations unchanged.
- [x] Update only Blueprint's Events feature and sharing image to match, preserving other event imagery and all original files.
- [x] Review desktop and phone appearance, verify reservation opening without purchase, and provide review screenshots before publishing.

## Blueprint reel and richer imagery
- [ ] Make the approved short vertical reel from original supplied quote and creative-table images, keeping approved event wording.
- [ ] Confirm the soundtrack and provide the checked video and editable project.
- [ ] Add more editorial page imagery without changing wording; awaiting confirmation of additional images.

## Blueprint story (approved plan, Dec 15)
- [x] Shared look template; vision-board mock-up and "feeling" flyer shown to owner first (awaiting her OK before the rest).
- [x] Remaining chapter flyers (feed and story sizes) made after owner OK.
- [ ] Reels: stopped by the owner on Dec 15 ("Stop the reels"); two unreviewed renders kept in Files under blueprint-story/work/reels. Resume only if she asks.
- [x] Four-chapter story on the event page, wording and reservations untouched; phone and desktop check.
- [x] Flyers and page screenshots saved to Files in the "Blueprint story" collection; nothing sent or scheduled.
- [x] Dec 15: page notes/captions and chapter labels removed; vision board opens the page; newer images in swipe rows (in preview, awaiting publish).
- [ ] Owner to decide: remove "Chapter" labels and "Visual inspiration" from flyers and the two reels.
- [x] Dec 15: phone shows one image per spot (no sideways scroll); Events page top uses the vision board instead of the lobby while Blueprint is featured.

## Blueprint reserve-early campaign (approved Dec 15)
- [x] Confirm plus button and guest fields on the published site without purchasing.
- [x] Prepare unchanged vision board as a small JPEG for email and MMS.
- [x] Test/deploy optional paid-attendee exclusions; save two approved campaigns and start both channels (dac97c92-79ae-4fbe-8661-8a881a54d378 / accd684f-62f7-4a30-8663-53b7c7054494).
- [ ] Automatic Campaign Studio rounds are sending 126 members / 810 non-member accounts before consent/suppression. Final totals await completion of email rounds then paced MMS; no manual re-send.

## Visible front desk payment failures
- [x] Add shared ten-second top-center failure notice and persistent inline reason to register, café, spa, shared Charge / Record Payment and 3D Secure charge screens without changing payments.
- [x] Verify simulated declines, duration, dismissal and narrow/desktop layouts in register, café, spa and Charge / Record Payment; all payment and order requests intercepted, no real charges or records.
- [x] Final checks passed: three focused tests, including 3D Secure failure staying open without retrying; build OK.

## Zarrianne customized facial (December 15)
- [x] Book December 18, 4:30 PM, 60-minute Customized Facial with Teresa at the listed $165, unpaid; preserve and link original request, record owner-confirmed phone agreement to texts.
- [x] Confirmation email logged sent and text confirmed delivered; both include correct treatment, provider, date/time and account/card/facial-intake steps. No intake answers or signatures entered, and no card charged.

## Blueprint founder letter email (December 16)
- [x] Prepare and check the complete unchanged letter with two pictures; separate “her spark is back” image excluded. Live Campaign Studio preview matches local rendering; bold/italic/signature, phone/desktop, images and reservation link checked; two unscheduled drafts saved.
- [ ] Owner decides whether to replace the small “her spark is back” image inside the original collage; no collage edits or messages yet.
- [x] Read current email audiences with suppression, paid-reservation exclusions and lowercase cross-audience deduplication: 123 member and 768 non-member eligible addresses.
- [ ] Schedule for December 16 at 10 AM Detroit only after owner approves the finished preview; texts await her separate letter.

- [x] Wide 16:9 (1920x1080) copy of the founder-letter email preview saved to Files
- [ ] Founder letter email: send the owner's own version (Blueprint_Editorial_V2) to members, non-member accounts and the transferred list; waits on her go-ahead on the plan and preview

- [ ] Founder letter (Storm's own design): three unsent drafts ready (members, non-member accounts, transferred list); sends only after she approves the preview

## Remaining security items (Dec 15 2026)
- [x] Application card step no longer attaches to existing payment records or reveals blocked emails; blocked emails cannot be approved
- [x] Application confirmation email answers the same for everyone and sends once
- [x] Aella Sculpt member price for active members only
- [x] Low café reviews flagged on the admin dashboard (Hide from menu / Leave it up)
- [x] Café reviews publishing and presale extra addresses marked as intended
- [ ] Not tried with a real application: saving a card on the live application form after this change (it would create a real payment record)

## Blueprint guest list and print-request form (December 16)
- [x] Private per-guest form (favorite color, horoscope, files/links to print, anything else) with no sign-in; checked on a phone-sized screen with stand-in saving (no real guest form touched)
- [x] Staff event page (events portal): guest count, who filled in the form, answers, files, print view, copy form link
- [ ] Not tried with a real guest link: uploading a real file end to end (would write to a real guest's form)
- [ ] Form cut-off set to Thu Dec 17 8 PM pending owner's choice
- [ ] After wording is approved: send form link by email + text to paid guests, and automatically to new reservations
- [ ] Message to reserved guests must say: lots of stickers, a printing station and various things on hand; the form is for anything specific and unique to them to have ready. Send only after owner approves wording

## Blueprint click tracking and reminders (December 16)
- [x] Record who taps links in campaign texts (email clicks already recorded); starts with texts sent after the next publish; checked with a stand-in tap, no real text sent
- [x] Reminder list in Campaign Studio: people who clicked a Blueprint email or text, or started reserving and did not pay, and have not reserved (32 people, 16 with a phone, Dec 16)
- [ ] Send reminders only after owner approves the wording
- [ ] Guest form message to the 12 reserved guests still waits on owner's answer; form cut-off stays Thu Dec 17 8 PM unless she changes it
- [x] Real preview of the guest form email saved to Files and shown to owner

## Unfinished checkout outreach, one system (December 16)
- [x] One follow-up system for event reservations, spa bookings, class passes and Seasonal Edit classes, membership application attempts and online gift cards; first follow-up at 2 hours, second 24 hours after the first, never more than two; replaces the event-only reminder and the old class pass reminders (three emails, every-15-minute check retired)
- [x] Campaign Studio → Unfinished checkouts: list, follow-up history, opens/clicks, completed after follow-up, recovered revenue, skipped reasons; Wording tab to edit, preview, test to own address, switch on/off, custom wording per event or treatment
- [x] Rules tested (11 tests); staff screen checked at computer and phone size with one stand-in line that was removed
- [ ] Every category is off: waiting on the owner's approved wording (subject, note, button for first and second follow-up), event reservations first
- [ ] Owner to say whether texts should be part of this (built as email only, as her brief describes)
- [ ] Not tried: a real follow-up reaching a person, preview/test with real wording (none exists yet), and the timer firing after 2 hours
- [ ] Personal training and Aella Sculpt online purchases charge the saved card at once, so they have no unfinished state to follow up; shop, Gut Reset and Mother's Day checkouts are not yet connected; Mother's Day and application "send reminder" buttons for staff are unchanged
- [ ] People with unfinished checkouts from before today are not in the new list and are not emailed unless the owner asks

## Approved Blueprint picture text (December 16 evening)
- [x] Start the owner-approved burgundy flyer and exact wording to all three consent-checked lists together, excluding paid reservations and duplicate phones (Campaign Studio 9827d09d-6397-4d35-bd6a-7a7d5de5aa59); first real deliveries verified.
- [ ] Final delivery totals await the paced Campaign Studio send and carrier confirmations; do not resend handled numbers.
- [x] Keep link taps tracked even before the public short-link page is published; live redirect and six tests pass; guest-form messages and unfinished-checkout reminders remain off.

## Blueprint guest personalization form, owner's brief (December 16 night)
- [x] Form rebuilt to the brief: logo, white and beige look, exact introduction, five optional questions, "nothing needed" answer, exact confirmation; horoscope question dropped (not in the brief)
- [x] Images: JPEG, PNG, HEIC (JPEG print copy made, original kept), previews, progress, remove and replace; five images and two direct image links per guest, adjustable per event
- [x] Staff "Guest Preparation" on the event page: answers, image previews and downloads (one, or all for a guest), export, print summary, filters, printing status, "changed after printing", deadline and limits, send and resend buttons
- [x] Form appears under Forms in the guest's own profile once approved; a person who reserved several places gets one message and sees each guest's form
- [x] Tried start to finish with three stand-in reservations on a hidden stand-in event (removed afterwards): uploads incl. HEIC, edits, link check, statuses, downloads, and one guest unable to reach another's form or photos
- [x] Previews saved to Files (blueprint-guest-form/previews): desktop form, phone form, confirmation, staff section, profile row, email, text
- [ ] Waiting on the owner's approval of the previews; then switch messages on for the event and send to the reserved guests (email + text), and new reservations receive it automatically
- [ ] Site must be published before sending, so the link opens the new form
- [ ] Not tried: a real email and text leaving (no test send made), an upload from a real iPhone, and the staff profile page showing a guest's form (it shows on the event page and in the guest's own profile)
- [ ] Reminders to guests who have not responded are a button, not automatic; ask the owner whether she wants one automatic reminder before the deadline


## Blueprint preparation invitation to active members and non-members (December 16 late evening)
- [x] Owner choices: view-only full form for unreserved people, one Reserve your place button, same email as reserved guests, email and text.
- [x] Check the public preview with no private guest records or uploads fetched; favorite colors and horoscope visible, all fields disabled. Desktop and phone checks plus two saved tests pass.
- [x] Prepare two unsent Campaign Studio drafts with the approved wording, tracked links, opt-outs and text consent; active members only plus non-member accounts, excluding paid reservations (who keep their private forms).
- [ ] Send after owner publishes the new preview page; no invitation may point to an unpublished page. Unfinished-checkout follow-ups remain off awaiting approved reminder wording.

## Blueprint guest form on reserved guests' dashboards (December 17, just after midnight)
- [x] Card on the member and non-member dashboards for anyone with a paid place: event name, date, Not completed / Completed, button "Personalize My Vision Board"; goes away once the event starts
- [x] Seeing the form in the account is its own switch (Guest Preparation settings), separate from sending messages; switched on for The 2027 Blueprint
- [x] Checked as a stand-in reserved guest (removed afterwards): card on the member dashboard opens the form and turns Completed after submitting; card appears on the non-member dashboard; a person with no reservation sees no card. 4 rule tests added
- [ ] Owner to publish so the card is live for guests
- [ ] Email and text to the 14 reserved places are ready but not sent; waiting on the owner saying "send it". 9 places have an account (see the card); the other 5 reach the form only by the link in the message
- [ ] Not tried: the non-member dashboard past the "add a phone number" step for an account with no phone (the temporary test guest had none)

## Unsubscribe repair and owner Blueprint place (December 17)
- [x] Record Amal Ali's marketing opt-out without deleting her records
- [x] Build site unsubscribe page and sentence-style reply handling; 18 tests plus desktop/phone stand-in checks. Invalid signed requests refused live.
- [ ] Real signed-token opt-out/resubscribe click on live site not run (secret lives only on the server; no test email was sent); invalid-token rejection, live redirect, and 18 unit/stand-in browser checks passed.
- [x] Site published (cb321faf); legacyBrowserRedirect=true deployed on email-unsubscribe along with active marketing senders; live legacy link verified to redirect to https://stormwellnessclub.com/unsubscribe (no raw code).
- [x] Last 30 days have no tracked unsubscribe URLs; these records cannot identify everyone who tried the broken link. No inferred opt-outs.
- [x] Added owner's no-charge Blueprint place for storm@stormwellnessclub.com (ticket 1e0e1063-1516-4024-b561-c6133d87e286, $0, paid) and verified the dashboard card and private form open cleanly without submitting.

## Blueprint final invitation and deadlines (December 17)
- [x] Set guest forms to close at 10 AM December 18 Michigan time and verify access; owner private form is editable without submitting any answers.
- [x] Enforce midnight December 17 reservation cutoff for new checkout and payment confirmation in the app without changing existing paid reservations; tests and running-app checks pass.
- [x] Start the approved final email/text campaign for the three consent-checked lists, excluding reserved guests; existing tracking preserved, first 43 email acceptances verified, zero failures at that check.
- [ ] Final email/text totals await Campaign Studio rounds and carrier delivery; do not resend handled recipients.

- [ ] Publication requested for approved midnight reservation buttons (owner approved December 17); first live check still served the prior event-page code, so final deployed-version verification awaits rollout.

## Blueprint last-call active-member texts (December 17 evening)
- [x] Include already-reserved active members and prioritize active-member texts in the ongoing final campaign, without repeating handled phones or changing email exclusions. Deployed and enabled on the existing campaign; three audience-rule tests pass.
- [x] Verify the campaign remains sending and the active-member override is saved; latest checked active-member counts: 91 accepted, 8 blocked for consent, 14 failed/undelivered, 10 not yet handled. Final totals await campaign rounds and carrier confirmation; do not resend handled phones.

## Spa set-up holds (December 17 evening)
- [x] Attach Zarri-anne's booking to her account and verify card + waiver already complete; intake missing
- [x] Send approved intake text/email and verify text delivered and email accepted
- [ ] Finish shared reminder status, safe send logs and repeat-request handling
- [ ] Verify Holds at risk on admin and front desk, and guest intake access
- [ ] Deploy and check revised reminders; automatic extra client messages stay off pending wording activation


## Admin-only spa booking sources (December 19)
- [x] Add protected source capture and admin-only appointment attribution; preserve existing records and roles.
- [x] Connect guest, signed-in, package and explicitly linked request booking paths; keep customer screens unchanged.
- [x] Preserve campaign source through tracked email/text redirects and verify consent changes.
- [x] Verify classification, all associations and administrator-only access with isolated database tests; admin/unknown/non-admin/public display checked in the running app with practice responses, and live source privileges verified. No client messages or charges.

## December 19 membership corrections and PT repricing
- [x] Reverified both complete Stripe subscription lists; corrected Nada Alma and Nahla Hassan’s club records and saved separate action logs. Read-back confirms both cancelled; no messages or refunds, history and balances preserved.
- [x] Reconciled Susu Berry and Nadeen Aoun’s initial payments and November/December invoices against their actual Stripe invoice payments and captured charges, with no refunds or disputes. Each has $1,542.84 training principal paid and $2,457.16 remaining on the owner-confirmed $4,000 total; historical processing fees stay separate.
- [x] Prepared exact proposal: four $614.29 principal payments plus $18.66 processing fee each ($632.95 card total), January–April 11 for Susu and January–April 6 for Nadeen, Michigan dates. No training records, charges or autopays changed.
- [ ] Apply training payment reconciliation and revised autopays only after owner approves the exact schedule; Nadeen requires a replacement because her training subscription is cancelled. Review: .lovable/reviews/susu-nadeen-next-payment-review.md.
- [x] Owner approved both schedules December 19 at 12:00 UTC. Corrected both original training packages and November/December payment records; each has $1,542.84 training paid, $2,457.16 remaining and three distinct historical card receipts. Full before-change snapshots preserved in staff logs; sessions unchanged.
- [x] Susu’s Stripe schedule now bills four $632.95 card payments January–April 11, 2027, stopping before May billing; expanded Stripe phases and unchanged invoice list verified, with no immediate collection or client messages.
- [x] Validated and deployed the existing staff-only cancelled-schedule continuation action; eleven tests passed, and a live authorized attempt refused Nadeen’s missing-card case before creating any prices or schedule.
- [ ] Nadeen’s approved January–April 6 restart waits for a saved card: Stripe has no saved card on her linked customer and the old card is detached. No replacement schedule exists; corrected club amounts are saved and autopay remains cancelled. This is the remaining part of the reconciliation/autopay task above.
- [ ] Susu’s membership cancellation remains a separate pending action; her dues subscription is currently active, annual-fee subscription already cancelled. Do not cancel her training subscription when ending dues.


## Outdoor sauna seasonal closure (December 19)
- [x] Keep the outdoor sauna listed with “Closed for the season.” and remove customer booking actions, time-finder selection and saved-link booking access.
- [x] Verified main/classic menus and signed-out saved links in the running app; outdoor sauna is absent from the time finder and another Recovery booking opens normally. Four focused tests pass and build checks pass; signed-in saved-link behavior was not exercised. No live records or messages changed.

## Remove tour-before-finalization wording
- [x] Remove matching promises from the application, FAQ and membership search-engine copy; check email templates without sending messages.
- [x] Verify application and FAQ wording in the running preview, membership search-engine FAQ, and build results; public website changes wait for publishing.

## Edit existing personal training hours
- [x] Add edit/save/cancel to existing weekly hours and date exceptions; preserve row identity and existing appointments.
- [x] Verify weekly-hour and full-day-exception saves, cancel and failure handling with simulated staff schedules on desktop/phone; preview build OK. No live client schedules changed.


## Membership application presentation (December 19)
- [x] Remove personal-review and response-time promises from the application and received email; highlight optional Member Referral near the top.
- [x] Show every recorded answer and acknowledgment in Application Details, distinguishing historical missing values and consent evidence.
- [x] Verify full/legacy/long-answer staff views, public desktop/phone presentation and unsent email; preserve live records and existing staff actions.

- Verified four answer-display tests and public desktop/phone, full/long/legacy simulated staff applications, FAQ and membership search-engine copy. Email template and submission acknowledgment inspected without sending; live staff account and real application submission not exercised. No client records or messages changed. Email/static functions deployed; website controls wait for publishing.

## Spa therapist assignment
- [x] Automatically assign qualified available therapists to online requests/bookings, preserve existing no-approval behavior.
- [x] Staff request reassignment and booking choices show approval/availability; hide assignments from client booking displays and confirmation.
- [x] Therapist request alerts, 21 focused tests and 2 existing availability tests, simulated staff/client desktop/phone checks, live no-send verification and deployment. No real bookings or messages used.
- [ ] Arleacia's SMS alerts wait for her phone number; missing treatment approvals wait for staff input.

## Noor account pause (December 20)
- [x] Pause both Stripe collections as drafts, with no automatic resume, charge or notification; direct retrieval verified both, no open invoices.
- [x] Save only Noor’s suspended status with an administrative audit record.
- [x] Show Account paused on her account and staff access displays; live scan guard prevents an override for her paused account.
- [x] Five focused tests passed; simulated scanner, manual check-in, front desk lookup and member signed-record page checked on desktop/phone. Live status and guard read back, zero emails after pause. Build OK. Contract and historical records preserved.


## PDF email attachments and Noor’s documents (December 20)
- [x] Add staff-only private PDF attachments, safe validation, previews, duplicate protection and scheduled-document sending.
- [x] Eleven isolated tests pass; sender deployed and live no-send checks verify exact copy, attachment metadata, scheduled Detroit time and public rejection. Renamed PDF has the same SHA-256 as the upload.
- [x] Owner copy sent to storm@stormwellnessclub.com; provider reports delivered. Exact reply-to/body verified and downloaded attachment SHA-256 matches the original.
- [x] Noor email scheduled for December 20, 9 AM America/Detroit (14:00 UTC), provider 01a292a3-bb62-77df-9c4b-cfd744bf31d7. Direct retrieval confirms scheduled status, time, recipient, reply-to, exact body and one renamed PDF; no immediate client test send.

## Noor email branding (December 20)
- [x] Add Storm branding, no-reply sender, visible administrative reply banner, signature and verified contact links; preserve letter/PDF. Deployed preview and desktop/phone appearance verified; eleven attachment tests pass.
- [x] Original provider email confirmed canceled and its audit preserved as cancelled. Replacement 01a292ab-4b07-744d-88d2-80af64f3c48b verified scheduled for 9 AM Detroit, from no-reply@stormwellnessclub.com, Reply-To admin@stormwellnessclub.com, identical letter/PDF. Updated owner copy delivered.

## Noor email footer correction (December 20)
- [x] Top banner and stray signature address removed; labelled correspondence footer checked on desktop/phone. Eleven attachment tests pass; corrected owner preview delivered. Previous scheduled copy canceled; replacement 01a292bd-1cf4-7298-b187-d4aae77e4612 verified scheduled for 9 AM Detroit with no-reply sender, administrative Reply-To and byte-identical PDF.

## Ashley Wood refund and cancellation (December 20)
- [x] Stripe confirmed $250.78 monthly refund and $300.93 annual-fee refund; only actual Stripe fees of $7.00 and $8.34 retained.
- [x] Itemized Storm-branded receipt delivered to ashleywood60617@gmail.com; original payments, actual retained fees, refund amounts and references verified in the delivered email.
- [x] Both Stripe subscriptions confirmed cancelled without proration or final charges; Ashley’s membership reads cancelled/canceled. Two processed refund records and one cancellation audit preserve refund, fee, subscription and receipt references; no history deleted.

## Noor no-reply footer note (December 20)
- [x] Explicit no-reply footer and administrative reply link verified at desktop/phone widths; eleven attachment checks passed. Previous scheduled copy confirmed cancelled; replacement 01a292c4-ad58-7405-8f6c-f2fc99b47611 confirmed scheduled for 9 AM Detroit with unchanged letter/PDF, no-reply sender and administrative Reply-To.

## Membership applications closed (December 20)
- [x] Replace closed/reopening wording with invitation-only membership and Membership Invitation Form; recommend a current member referral, retain confirmed contact/tier/referral/note fields and individual access controls. Desktop and phone wording, fields, validation and no overflow checked; no submissions or messages sent; build OK.
- [x] /apply shows closed banner + membership interest form; applications refused in the database while closed; private access link opens the application; interest list, Grant access and open/closed switch under Applications → Membership interest. Form, privacy and link checked; owner notification sent on test; test entry removed.
- [ ] Owner to approve closed-page wording and form questions (question cards open); staff list screen not yet checked signed in; "Apply" buttons across the site still say Apply (wording unchanged, awaiting owner).

## Membership invitation requests: own screen, emailed invitations, tracking (December 20)
- [x] Requests moved to their own Membership Invitation Requests screen with a menu entry and new-request count; removed from Applications (old link redirects).
- [x] Send/Resend invitation by email with confirmation showing the wording, Copy link, Remove access, Not invited, status filters with counts, tracking details, private staff notes, export.
- [x] Test invitation sent only to storm@stormwellnessclub.com: delivered, link opened the application and the open was recorded, reminder timer armed for 5 days, removing access cancelled the timer and locked the link; made-up link stays locked. Test request removed. Seven rule checks pass; build OK.
- [ ] Not checked: the new staff screen while signed in as staff; an invited person submitting a full application (link-back to the request).
- [ ] Follow-up reminder is off; waits on the owner approving its wording.

## Membership application initials, signatures and explicit term (December 20)
- [x] Require and save all six initials plus typed/drawn signatures with server signing date and accepted document versions; staff details display the signature and initials; resubmission preserves previous signatures. Fifteen isolated tests pass; historical applications unchanged.
- [x] Revised application agreement states one year (12 months), no early termination option; handwritten signature line replaced by electronic signing; original documents preserved. PDF term and signing pages visually inspected; initial paragraph fit corrected. Desktop/402px phone signing and draw/clear checked with isolated access responses; no client submissions or messages. Build OK. Staff saved-signature screen not exercised live because no staff session was used.

## New membership agreement and annual-renewal signing
- [x] Preserved all existing documents and acceptance evidence; uploaded PDF is unchanged and its served SHA-256 matches the saved immutable version.
- [x] New agreement used for applications/member signing, activation acceptance enforced, approved application signatures carried forward; approved acknowledgment saved server-side.
- [x] Existing members receive annual-term signing notices and owner-only unsigned-renewal alerts; uncertain dates flagged, actual freeze days merged, no automatic access or billing changes.
- [x] Version-specific history and certificates verified; 23 isolated tests passed, desktop/phone signing and owner-alert fixtures passed, application PDF download matches upload, live current/state reads and administrator-only refusal verified. Certificate typed/legacy records visually checked with no layout issues and hash mismatch refused. No client records used as tests or messages/charges sent.
- [ ] Live member/staff signing and history screens remain unverified with a real staff/member account: requester preview account has no staff access and no linked membership. Isolated screens passed; no roles or memberships invented.
- [x] Owner approved the exact shorter annual commitment acknowledgment; apply it to the form and saved signing record.
- [ ] Renewal-date email wording and timing approved; automated delivery, per-renewal deduplication and delivery/visit tracking remain blocked: managed scheduling exposes static agent-created schedules only, no application runtime per-record delayed scheduling/rearm interface. No polling substitute or client sends.

## Renewal-date agreement clarification
- [x] Move existing-member portal notice from thirty days before renewal to renewal day; preserve initial signing and owner alerts.
- [x] Explicitly show that previous agreements stay on file and new signatures are saved separately.
- [x] 24 isolated agreement tests passed; desktop/phone signing and preserved-history checks passed; build OK. Real staff/member screen verification remains unavailable with the preview account.

## Mandatory independent membership acknowledgment
- [x] Exact separate five-paragraph acknowledgment immediately before application/member signing, separately required and saved server-side; application staff view shows saved text.
- [x] 27 isolated tests passed, including missing independent acceptance refusal and exact saved text; desktop/phone signing checked with isolated responses. Historical records and uploaded PDF unchanged; real member/staff screens remain unverified with preview account.


## Jennie class pay log (December 21)
- [x] Verify all scheduled classes through December 20 under the shared attendance/no-show rules: two payable classes, November 5 and December 8; $90 before deductions at the owner-confirmed $45 rate.
- [x] Save Jennie’s $45 instructor rate; create staff-facing PDF and internal class reconciliation, visually check the single page and save both in Jennie pay logs. No attendance or payroll payment changed.

## Christmas spa booking closures
- [x] Enforce Teresa’s December 24 cutoff with the one existing 1:30 PM appointment protected, and close all spa bookings December 25; saved live closures and unchanged confirmed appointment verified.
- [x] Show saved closures in calendars/staff schedule; 27 isolated rule tests passed, desktop/phone public cutoff and disabled Friday checked, live public conflict checks reject Thursday afternoon and therapist-free Friday while Saturday remains open. No appointments, charges or messages created. Real staff schedule visual check remained unavailable because the existing preview account receives Access Denied; staff display added but not exercised with a staff account.

## Storm December 23 PT availability
- [x] Weekly-hours and date-exception Edit bring the correct filled-in form into view; phone/desktop changing and intercepted saving verified. Real staff access remains unverified because the preview account has no staff permissions; isolated staff responses were used.
- [x] Saved only Storm’s December 23 5:30 PM and 6:30 PM waitlist markers. Live client reads for both Personal Training and Semi-Private return exactly those two times as full; hidden hours stay hidden.
- [x] Nine isolated safety tests pass (joining/deduplication, ordinary request and change refusal, blocks/classes, privacy). Client desktop/phone show Waitlist and open review without joining; all three existing appointments have identical before/after record hashes. Latest build OK; no messages, charges, real requests or waitlist entries created.

## Unassigned spa bookings and closures
- [x] Distinguish unassigned appointments from explicit whole-spa closures in shared public/member, Sculpt and staff availability; preserve resource conflicts and holiday closures.
- [x] 23 regression/closure tests pass and build OK. Browser with isolated busy/closure responses confirms unassigned 1 PM stays open, assigned bookings retain cleanup conflicts and December 25 stays disabled. Read public/member booking, Sculpt, staff booking/rescheduling, guest checkout and the live shared conflict/closure functions; no background path uses this time-list rule. No client bookings, records, charges, permissions or messages changed.

## Cancel test facial and accept Jaime’s request
- [x] Cancelled only Sahar Durant’s December 23 1 PM test facial, with reason Test booking; no refund, charge or cancellation message.
- [x] Accepted Jaime Brining’s December 26 1:30 PM Detoxifying Purity Facial with Teresa Tyler in Spa Room 5, $165 unpaid/in-person; working hours and live conflict check required in the same atomic write, request linked as Booked.
- [ ] Jaime’s confirmation email waits on a staff sign-in: available preview account stormfitnessllc@gmail.com has no staff role. Do not report sent; owner can send from the appointment. No text consent recorded, so no client text requested.

## Restore non-member payment actions (December 23)
- [x] Confirm and restore the deleted ten payment/card actions from the last intact version, preserving current card-link tracking and existing authorization/ownership checks.
- [x] 26 isolated payment, card-link and spa-setup tests pass; restored function deployed. Tests execute the actual action switch with stand-in services; no real charges, card setup links, messages or client records were created.
- [ ] Full real-card payment and staff email delivery were intentionally not tested; require an owner-authorized transaction.

## Daughter’s initiation-fee gift voucher (December 23)
- [x] Reserved and read back $300 inactive code STORM-D9PF-7HQJ; recipient fields blank, no account linked, no delivery email. Prior payment noted with method unspecified; no charge or messages.
- [x] Updated the same reserved voucher to MEM-87901 and recorded prior Clover payment; verified $300 balance, pending status and blank recipient details. No additional charge or message.
- [ ] Add the daughter’s name/email and arrange staff initiation-fee redemption when the owner supplies them; do not promise automatic online initiation checkout support.

## Trainer schedule undo, previous hours and past waitlist requests (December 23)
- [x] Removing trainer hours or time off asks first, shows Undo in the panel, and records every edit/removal; staff-only restore, refused twice and for non-staff (5 database tests).
- [x] Ended hours and passed time off move to a closed Previous section with Add again; removed ones also have Restore. Checked on desktop and phone sizes with stand-in data only.
- [x] Past-dated waitlist requests move to a closed Past requests section on the desktop Requests page (phone tab and calendar already show only today onward). Rule tested; this screen was not opened in a browser.
- [x] Klaudia's 13 November one-day hours the owner removed before the record existed were saved into Previous hours from an earlier lookup. Her current hours were not changed.
- [ ] Owner to try it on her own phone after publishing.


## December 26 shared-room massages
- [x] Add a staff-approved exact two-appointment room-sharing exception; preserve therapist clashes, closures, cleanup and third-booking protection; atomic failure tested.
- [x] Booked Unique Hill with Teresa and Janeir Hartsfield with Arleacia, December 26 at 11 AM, 60-minute Storm Signature Massage in Spa Room 4; private $60 guest-pass note, $155 service price each, both unpaid with no payment intent. No recurring hours or existing appointments changed.
- [x] Recorded the owner's report of verbal text consent on both phones, preserving STOP/account opt-outs and a per-appointment audit trail.
- [x] Verified live public busy slots hold both appointments including 15-minute cleanup, and the live public checker refuses a third room booking. Separate account/intake/card links and private-note exclusion tested without sends; card setup-only flow exercised with mocked Stripe, never real cards or new accounts.
- [x] Sent both guests' confirmation email, confirmation text and separate account/intake/card setup text using the owner-selected Sahar Durant administrator account. All four texts are marked delivered; both emails are recorded sent (inbox delivery not confirmed). Private guest-pass note excluded; no charges.
- [x] Verified both guests appear on December 26 in the real staff calendar using Sahar Durant's authorized account; no staff roles changed.

## Christmas gift-card email (December 23)
- [x] Owner chose members and non-members, email only, Christmas Eve pickup 9 AM–1 PM; plan approved for preparation, not sending.
- [x] Saved bespoke Christmas draft 8dfb4627-c900-4f9e-8988-f909a1f0e72b; live gift amount choice verified, desktop/phone design and links checked. Campaign Studio custom-design preview exercised with isolated responses; real requester has no staff access, no roles changed. Both tracked links preserve #gift-cards; open pixel and unsubscribe checked without requests or sends.
- [x] Owner approved the exact finished email and sending tonight; email only. No tests to customer addresses.
- [x] Email completed: 3,177 sent, 49 skipped, 1 failed; verified campaign status sent. No Christmas texts were part of that email campaign.
- [x] Pre-send roster: 3,230 unique addresses, 49 suppressed and excluded, 3,181 eligible. Account-only unsubscribes are recorded in the same suppression table. Live staff screen confirmed delivery and opens recording; tracked gift links preserve the gift-card section.
- [ ] Approve unfinished gift-card checkout follow-up wording separately; existing other-purchase wording is blank and off.

## Approved Christmas gift-card text (December 23 evening)
- [x] Owner approved exact text and sending once to eligible members/non-members, with consent, opt-out and duplicate protection.
- [x] Prepared text-only campaign 993014cd-75e5-4faa-a916-a9b308c27506 using Sahar Durant’s authorized account; no email resend. Started the existing paced Campaign Studio sender.
- [ ] Verify final sent/failed/skipped totals and carrier delivery after paced sending completes; do not resend handled phones.
- [ ] Follow-up wording requires separate owner approval; follow-ups remain off.

## Duma parent massage gifts (December 24)
- [x] Save two separate active $155 Storm Signature Massage — 60 gift vouchers, Emanoil Duma and Ecaterina Duma; Clover recorded as owner-reported payment, full-treatment coverage, no expiry or messages, no charge or booking.
- [x] Read back separate codes, recipient names, balances, treatment coverage and Clover method before returning the codes.

## Duties & Operations (December 25)
- [x] Make Reception task-list banner and admin Front Desk entry clear, with separate-tab opening; display missing timetable hours and an authorised management setup link.
- [x] Check both separate-tab destinations, original tabs staying open, missing-hours message, management-only setup link and existing progress at 1280px/402px using simulated responses; latest build OK. Live staff checks unavailable because the requester account has no staff role; no live records or permissions changed.
- [x] Add permanent operations storage, safe staff actions, management configuration and preserved history.
- [x] Add Front Desk department checklists, independent rounds, opening/closing, spa appointment workflow and handoff.
- [x] Add management templates, timetable, inspections, history and completion trends.
- [x] Verify rules with 20 isolated tests and desktop/phone workflows using intercepted test records; live database has 165 duties, zero staff completion records and explicit protected grants. Latest build OK.
- [ ] Authorized management supplies additional opening/closing-only/service-specific therapist duties. Timetables are optional after the December 29 fix; no hours or treatment protocols invented.
- [ ] Live staff/management saving and real cross-device synchronization check waits for a staff-enabled preview account; the current requester-matched account shows Access Denied. No roles granted or real staff performance records created.

## Selected security issues (December 25)
- [x] Fixed the 36 selected findings: database protections (three database changes), payment/email/alert code, staff screens; 54 rule checks pass and live refusals confirmed with the non-staff preview account and signed-out requests. No records deleted, nothing sent or charged.
- [ ] Staff-side behaviour not exercised live (no staff preview account): billing contact notes, cancel-membership history, class pass/PT sales for other people, pay-period marking, gift-card desk checkout.
- [ ] Owner to know: repeat applications now need that email's invitation link; staff other than the owner cannot issue passes/packages/points to their own account; clients whose saved card sits on an older email-matched payment record may be asked to add a card again.

## Required Sex on membership invitation requests
- [x] Add nullable stored answer, required Female/Male selection, admin/export/owner notification and preserved later submissions.
- [x] Six tests pass; desktop/phone required field, simulated admin/export and deployed invalid-answer refusals checked without live requests or messages. Build OK.

## Gift-card email confirmation (December 25)
- [x] Correct read-only confirmation results, bounded delivery checks and pending/sent/scheduled/failed display.
- [x] Correct staff gift issuance's unconditional sent message; read staff selling/resending, scheduled delivery, Stripe fulfillment and account/admin history plus get_my_gift_cards.
- [x] 13 tests pass; desktop/402px notices and staff issuance checked with intercepted responses. Gift confirmation, staff creation and scheduled delivery functions deployed. Six recent online gifts are recorded sent; no real purchases, messages or settled records changed.

## Gift card buyer access and Samar's confirmation (December 25)
- [x] Samar Hannawi: one approved confirmation email and one text sent (text delivered; email recorded sent), tracked under "Gift card sent confirmation — Samar Hannawi"; gift email to Farah not re-sent; card, balance and payment unchanged.
- [x] Dashboard confirmation for recent gift cards (member and non-member), buyer view with Download (PDF), Email it again, Email a copy to me; members get a My Gift Cards page; buyer-only server check and 3-a-day cap; phone header fit.
- [x] 30 tests pass; desktop/402px checks with made-up cards and intercepted responses; live refusals confirmed for signed-out and non-buyer accounts. No real buyer re-send was made.
- [ ] Owner publishes so customers see the dashboard confirmation and new buttons.

## Saved cards on tomorrow's massage bookings
- [x] Confirm both saved cards in Stripe; attach Unique's booking to her existing account and correct booking email, without charging.
- [x] Show saved card, waiver and intake directly on admin/Front Desk bookings and therapist schedule; staff-controlled account linking with safe phone/name matching.
- [x] Unique's intake-only text delivered; email recorded sent to corrected address. No message to Janeir, no charge.
- [x] Four database rule tests pass; real saved cards visible in admin, Front Desk and therapist schedule on desktop/phone; practice-only linking request exercised without live client changes. Code check passed.
- [ ] Owner publishes the new staff card/status display.

## 2026 year in review (Stories and Instagram post)
- [x] Prepare and check the approved preview-only recap: seven Instagram post and seven Story pictures, real club photos, verified highlights, nothing published.
- [ ] Café highlight remains out until café quantities and Clover sales are reconciled.
- [ ] Waiting on owner: Clover café sales, older personal training visits, supply counts (wipes, bottle filler, loofahs, shampoo). Then recount, get highlights approved, design.

## Red Light and dry cryo booking notice
- [x] Remove two-hour notice only for Red Light Therapy and dry cryo; retain past-time, availability and other-treatment checks.
- [x] Four isolated rule tests and five guest-date tests pass; preview shows 4 PM choices at 3:57 PM for Red Light and ZeroBody Cryo, while massage begins at 6 PM. Guest booking check deployed; no real bookings, charges or messages. Website publishing remains the owner’s action.

## Front Desk and Admin sign-ins kept apart
- [x] Front Desk pages use their own sign-in even when a front desk account signs in on the ordinary sign-in page; verified side by side with stand-in accounts (not real staff logins, not Safari). Publishing is the owner's action.

## Personalized member approval welcome
- [x] Diagnose the December 27 activation error: Lara Hazimeh has no Membership Agreement acceptance on record; subscription creation was refused by the signing check. No activation, charge or applicant message performed during diagnosis.
- [x] Send one visual welcome sample to storm@stormwellnessclub.com: provider accepted and email audit recorded sent December 27 at 5:34 PM Detroit. Fictional Alex, real club photos, shared welcome renderer; recipient restriction and eleven tests pass. No applicant approval, applicant email or website publish.
- [x] Prepare an editable, photo-led welcome preview using fictional applicants; letter, arrival, selected experiences and activation steps in one email. No sending or approval actions in the preview.
- [x] Verify desktop/phone rendering, editing, images-disabled fallback and eight isolated personalization/security rules. Three fictional profiles checked; all images load; zero approval, AI, payment or email requests from preview. Build OK.
- [ ] Owner reviews and approves the sample design and wording before enabling real applicant welcomes.
- [ ] After that approval: connect individually reviewed drafts to the existing approval/send flow, save approval before sending, add send-only retry and duplicate protection, persist reviewed content and tracking, reconcile existing activation follow-ups without enabling unapproved reminder wording. Exercise all approval variants without real sends or charges, and deploy changed email functions. No website publish without owner instruction.

- Dec 27: Membership Agreement no longer blocks activation or dues. Built: block removed (charge step, payment link, member's own activation, bulk, final activation); front desk notice on check-in, scanner and member card until signed; dashboard banner with sign and open buttons; real refusal reasons on charge screens. Open: not published; not walked through with a real member; signing at the desk still happens in the member's own account.


## Aya monthly Silver renewal (December 27)
- [x] December 28 approved staff changes: authorized existing storm@stormwellnessclub.com Admin account; moved Ayah Bakri’s original appointment and linked confirmation to Klaudia’s 9–10 AM, preserving package, payment status and duration. No other pending 8 AM requests or waitlist found; one-date 8–9 AM block saved. Read-back confirms four clients at 9 AM; client time list omits 8 AM and retains full 9 AM. Assigned Nadeen’s saved Amex 1005 to four future installments; Stripe read-back confirms the card and unchanged January–April 6 schedule at $614.29 training + $18.66 fee = $632.95. Paid history untouched; staff billing page shows Amex 1005; no charge or messages.
- [x] Existing live Stripe dues schedule switches to $200 Silver plus $6.29 processing fee after February 8, 2027 at 11:54:57 PM Detroit; releases to continuing monthly billing. Read-back verified; current annual term, card, annual fee and PT unchanged, no new invoice.
- [x] Deploy transition-only monthly billing synchronization while retaining founding history; four phase-guard tests and 13 payment/display tests pass, build OK. Real February transition is future and was not executed as a test. Upcoming-payment display corrections are in preview until publishing; the Stripe schedule and billing handlers are live.


## After-hours support replies
- [x] Enabled event-driven holiday-aware replies; 33 isolated timing/delivery/shared-hours tests pass, with bounded failure-only retries and no idle polling.
- [x] Afifa’s approved impersonal reply accepted by the email service and logged sent; exact reply saved and Membership support conversation resolved, membership/billing unchanged. Duplicate live invocation skipped.
- [x] Deployed sender/handler and protected claim migration; staff Support Inbox shows today’s resolved Afifa thread and full approved reply; shared holiday footer preserved, unauthorized caller rejected. No live test messages or billing changes.

## Support mobile/desktop review and Received reminders (December 28)
- [x] Reviewed live Admin/Front Desk/Reception screens with temporary test account and open-hours test messages; no test emails/texts. Member/non-member forms checked at 1280px and 402px using isolated responses (not real member accounts).
- [x] Received, reply and resolution refresh all stations; two independent browser contexts verified remaining-message feedback, final silence, new-message rearming and same-browser-only mute sync. Distinct support/café waiting summaries and waiting-first lists.
- [x] Staff-only automatic reply time lookup shown on all staff screens at both sizes; automatic replies remain open/unreceived. Holiday rules and duplicate/explicit-resolution guards verified without external sends.
- [x] 46 isolated rules/tests pass, build OK; test permissions/messages cleaned up. Source changes require publishing; actual speaker playback and production email delivery were not exercised in this review.

## Membership invitation experience (December 28)
- [x] Updated the existing invitation email to the supplied letter and matching editorial design; sender deployed, exact branch locally rendered at phone/desktop sizes, no sends.
- [x] Added the private invitation welcome step; phone/desktop checks pass for discovery in a separate tab, token/referral preservation and invalid-access refusal.
- [x] Initial 12-month commitment and itemized estimate use existing tier/gender/founding prices and processing rules; annual/initiation fee counted once, billing untouched.
- [x] 20 isolated access, invitation, estimate and signing tests pass; phone/desktop welcome/discovery/draft recovery checks pass. Email sender deployed; frontend requires publishing. No production invitations or charges exercised.

- [x] Membership Agreement: removed "previous agreement" wording from member account and staff profile; old agreements stay saved as records (staff-only closed "Records on file"); owner shown member signing screens (Dec 28). Staff profile card checked by automated test, not by screenshot.

## Staff duties without fixed shift hours (December 29)
- [x] Remove timetable prerequisite; initialize today's checklists safely and preserve separate rounds and staff history.
- [x] Correct untimed states across task pages, Reception, handoff, appointment duties and reports.
- [x] Verify 29 focused tests and six isolated browser workflows across staff/admin/Reception at desktop and phone sizes; latest app checks pass. No publication, messages, real staff completions or permission changes.
- [x] Verified with the owner's selected real Front Desk account: opening and closing duties appear automatically, all six departments and five rounds are visible, missing initials are refused, and a separate practice duty saves completion/initials/time and survives reload at desktop/phone sizes. Confirmed the saved action belongs to Front Desk; removed only temporary practice records. Actual staff completions and history unchanged; no publication or messages.

## Class waitlist promotion (December 29)
- [x] Confirm Front Desk table saves are refused while the old screen reports success; Katherine Davenport remains waiting for December 31 with no booking and a refunded hold.
- [x] Add staff-checked atomic promotion/removal and update the shared Admin/Front Desk class roster; return actual save failures and show the roster after success.
- [x] Verify 19 focused tests for hold transfer, rollback, duplicate prevention and staff access; real Front Desk practice promotion saves the booked name, removes it from the waitlist, survives reload and appears on phone. Simulated refusal preserves the dialog and sends no confirmation. Removed all practice records; no real charges, messages or client promotions. Frontend needs publishing.
- Migration 0318 also applied already-pending 0313–0317 (Founder shared steps, assistant account, my work, records, calendar privacy); disclosed to owner. Previously skipped 0204 remains skipped, not reapplied.


## Class roster counts (December 30)
- [x] Keep cancelled names and history visible while using occupied seats for roster/header and remaining-seat controls across the shared Admin, Front Desk and kiosk page.
- [x] Six focused tests pass; real Front Desk and Admin both show nine occupied seats with the cancelled tenth name retained, including reload and phone checks. No bookings, credits, messages or publication changed.

## Non-member single class price (December 30)
- [x] Confirm saved active single pass is already $35; preserve Stripe prices and past purchases.
- [x] Correct stale fallback displays, staff drop-in charge amounts, manual single items and single-price estimates to $35; member and pack prices unchanged.
- [x] Six focused tests passed; real Front Desk screen shows $35 non-member and $25 member without saving a booking or charging. Build OK. Existing low-contrast inactive tabs remain unchanged; frontend requires publishing.

## Safe waitlist card promotion
- [x] Reserve a seat and validate the server price before card payment; retain existing pass/credit behavior.
- [x] Coordinate payment, confirmed booking, refund and interrupted-attempt recovery on the server; deployed class-waitlist-promote and stripe-payment.
- [x] All 44 focused tests, typecheck and deployed unauthenticated/invalid-request checks pass; no real payments, messages or publication.
- [ ] Real Front Desk screen verification awaits account sign-in approval; the earlier request was cancelled when the payroll request arrived. Keep the monitoring finding open until this check passes.

## Teresa payroll, December 14–27, 2026
- [x] Read all appointments and tips; preserve owner-confirmed Nawres $40 and Yasmin $20 cash separately from payout.
- [x] Owner approved $35/hour for facials, body wraps and sports stretching for this period; completed-visit subtotal is $627.08 including $94.75 card tips, excluding $60 cash already received.
- [x] Owner confirmed Kevin Ferguson's December 24 massage was performed; add $35 service and $6.50 turnover. Revised 12-visit subtotal: $668.58; no recorded Kevin tip.
- [x] Owner confirmed Jaime Brining did not attend; exclude from payroll.
- [x] Cancelled Jaime's December 26 facial, preserving information; no charge, refund or messages.
- [x] Produced and visually checked one-page employee and internal drafts with 11 completed treatments, $94.75 card tips and $60 owner-confirmed cash tips.
- [x] Created final employee and internal sheets: 12 performed treatments, $495.83 service, $78 turnover, $94.75 card tips; payout $668.58, $60 cash already received separate.

- [x] Revised both final payroll sheets (v2): Kevin completed with $35 cash; total cash received $95, payout unchanged at $668.58. Mariam Sculpt visits remain in prior payroll only; preserved all earlier files.

## Ammanee Mohammad account merge (December 31)
- [x] Inspected all UUID/JSON references and verified the existing Stripe customer by email and linked-ID searches plus its saved Amex. Both client records, contact history and waiver dates are retained.
- [x] Consolidated the paid 80-session PT pass, sale, payment, manual charge, audit ownership, message history and marketing linkage under her actual login. Guarded transaction verified unchanged balances, payments and bookings; older record marked merged, not deleted.
- [x] Three focused tests and isolated Admin/Front Desk browser checks pass: one client, saved card, earlier waiver/contact history, payment and old-link redirect. Actual preview account has no staff roles, so permissions and reads were simulated; saved merge verified separately in live data. Build OK; screen correction needs publishing. No charges, messages or publication.

## Other pending appointment requests (December 31)
- [ ] Linda Hakim’s January 2, 10 AM wrap: 90-minute/$290 upgrade; awaiting separate plan approval.
- [x] Add drag-to-move PT calendar appointments and owner-only saved availability override choice; retain real booking-clash checks. Applied 0322/0323; existing reschedule checks still decide every move.
- [x] Eight isolated calendar-time/owner-permission tests passed. Actual calendar drag, saved choice/reload, hard clash rejection and phone details passed with simulated staff/data and all writes/sends intercepted; no real appointments moved. Screen needs publishing. Specific earlier refusal remains unconfirmed without appointment details; preview account has no staff roles.
- Unrelated historical migration 0204 remains skipped as reported by the migration tool; not reapplied or changed.

## Storm January 1 hours and package booking (December 31)
- [x] Storm's 11:30 AM–1:30 PM Friday window was dated Thursday December 31 and applied to no day; moved to Friday January 1, 2027.
- [x] Hours screen sets the day from the start date and refuses dates that never include the chosen day. Tested by rule only; not clicked through on screen.
- [x] Bookings use the client's next same-type package when the chosen one is fully held (0325); booking window shows held sessions and picks a package with a free one. Ten tests and a simulated booking-window check passed with all saves blocked; Ammanee's session was not booked. Screen changes need publishing.

## Spa early cancellation choices
- [x] Store client refund/reschedule/credit requests with authoritative Detroit notice and ownership checks; never move money automatically.
- [x] Use one choice screen in both client booking lists; preserve appointments on reschedule requests.
- [x] Show pending requests in Admin, Front Desk and therapist schedule; processing settlements remain pending, never reported as done.
- [x] Test request rules and client/staff screens without real cancellations, charges or sends.

- Verified 13 request-rule tests and eight simulated browser checks, with all writes intercepted. Frontend changes need publishing; no real appointment, money or messages changed. Existing interrupted-settlement recovery remains outside this request.

## Membership invitation journey review (December 31)
- [x] Removed founder-review wording from the invitation email and welcome screen (owner's exact copy); send-email and membership-invite redeployed. No invitation sent.
- [x] Discover Membership keeps the invitation (Return to Your Invitation / Begin My Application) and gained the approved "How membership works" section.
- [x] Membership & Payment Summary shows tier, recurring amounts, frequency and the 12-month commitment; one payment authorization replaces the $300 and card-on-file lines; wording, agreement version, tier, summary and time are saved and shown in the applicant record.
- [x] Approval: annual fee cannot be charged twice (fresh status read + one payment reference per application and card); changed tier or price stops before charging; single approval now uses the same price list as batch approval ($175 men, was always $300).
- [x] Eleven rule tests and seven practice screen checks passed with every save, payment and message blocked; report saved to Files. Screen changes need publishing.
- [ ] Not tested: a real invitation email arriving (needs one approved test send to the owner), the staff screens for sending and approving, a live submission and a live approval charge. The manual charge box in Applications is unchanged.

## Sponsored-membership deployment (January 1)
- [x] Confirm de16f99a application code unchanged; Alise already sponsored, last day December 31, 2026 unchanged; Sahar sponsored with no end date and saved annual-fee plan.
- [x] Apply docs/end-sponsored-memberships.sql byte-for-byte as 0331; verify ending function and active end-sponsored-memberships-daily job (10 9 * * *). No manual job run.
- [ ] Apply docs/sponsored-ending-notice.sql: blocked because Lovable refuses raw HTTP schedules in migration SQL. Waiting for owner permission to use the managed-schedule method instead of applying this file exactly.
- [ ] Deploy send-email and sponsored-ending-notice, then publish and verify both jobs; held to preserve requested order. No code changes, charges, refunds or messages.
