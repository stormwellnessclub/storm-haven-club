# The 2027 Blueprint: Event Page & Conversion Overhaul

Transform the existing public page for **The 2027 Blueprint** (`/events/the-2027-blueprint`, Friday, December 18, 2026, 5:30 PM to 7:30 PM) from a basic listing into an editorial invitation that communicates the intention, psychology, personalization, and community behind the evening, while giving it prominent temporary placement on `/events`.

This stays strictly focused on The 2027 Blueprint and does not begin the broader Events Ecosystem Phase 1 overhaul.

## Visual direction & inspo images

- Draw the mood and color feeling from your uploaded inspiration images (deep warm espresso/chocolate tones paired with soft cream serif typography, intimate candlelit warmth, and confident editorial pacing) within Storm Wellness Club's existing visual identity.
- Keep all 7 uploaded inspiration images strictly as mood references. Do not display them as Storm Wellness Club event photographs.
- Use only existing approved Blueprint assets already in the project (the golden vision-board cover, the framed vision-board table photo, and the amber 2027 visual).
- No em dashes anywhere in the public copy, no generic icon cards, no fabricated testimonials, and no public display of registration numbers, attendance counts, or remaining seat counts.

## What will change on `/events/the-2027-blueprint`

1. **Hero (Section One)**: Full-width editorial header with navigation and footer, exact approved copy (**THE 2027 BLUEPRINT**, *Design your year.*, subtitle, **Friday, December 18 | Storm Wellness Club**), visible event time (**5:30 PM to 7:30 PM**), approved pricing (**$70 Members / $95 Nonmembers**), and **Reserve your place** button visible early on mobile and desktop.
2. **The Intention (Section Two)**: Editorial introduction with the exact approved heading (**An evening dedicated to the woman you are becoming.**) and copy.
3. **The Psychology Behind the Experience (Section Three)**: Warm deep-espresso editorial band inspired by your mood images, with the exact approved heading (**From envisioning to becoming.**) and copy connecting guided reflection, personalization, and behavioral psychology.
4. **Your Evening at Storm (Section Four)**: Editorial layout (pairing the approved framed vision-board table photo with refined typography rather than five generic icon cards) presenting all five approved experience elements and closing with **All vision board materials are included in your reservation.**
5. **A Note From Our Founder (Section Five)**: Visually distinct standalone editorial letter (**A NOTE FROM OUR FOUNDER** / **An intention that extends beyond one evening.** / full approved letter signed *Storm, Founder, Storm Wellness Club*). Because no approved founder portrait is currently on file in the project, this will be designed as a standalone letter with no generated or unrelated photo.
6. **Gathering at Storm (Section Six)**: Restrained text-led editorial section with the approved supporting copy referencing Storm's ongoing community traditions. Because authentic photographs from the sound experience, Under the Harvest Moon, and Higher Self Society's first gathering are not currently in the project, no placeholder gallery or unrelated imagery will be added.
7. **FAQ (Purchase Confidence)**: Clean, restrained Q&A answering only verified details:
   - Membership requirement (open to members and nonmembers; no membership application required)
   - Materials (all vision board materials are included)
   - Personal photographs and inspiration (on-site printing station included)
   - Attending solo and prior vision boarding experience (welcoming, guided evening)
   - Arrival time and length (5:30 PM to 7:30 PM, 2 hours; confirmation notes arriving 15 minutes early)
   - Note: No cancellation policy is currently saved on the Blueprint event record, so we will omit the cancellation-policy answer rather than inventing one (we can add it as soon as you share the exact policy).
8. **Reservation Experience (Section Seven) & Sticky Mobile Bar**: Uncluttered closing booking section with the exact approved details, member ($70) and nonmember ($95) pricing, inclusions, and **Reserve your place** button opening the existing embedded Stripe checkout (no account required for nonmembers). Includes a restrained sticky mobile **Reserve your place** bar that appears after scrolling past the hero and hides when the booking section or checkout is open.

## Prominent placement on `/events`

- Feature **The 2027 Blueprint** prominently at the top of `/events` with the exact approved copy (**THE 2027 BLUEPRINT**, *Design your year.*, short description, **Friday, December 18**, **Discover the evening**) and a direct crawlable link to `/events/the-2027-blueprint`.
- Ensure later Higher Self Society gatherings do not displace The 2027 Blueprint while it is upcoming, without removing or unpublishing any other event.
- Automatically expire the featured Blueprint placement once the event ends (December 18, 2026 at 7:30 PM Michigan time).
- Clicking The 2027 Blueprint anywhere on `/events` will go directly to its full editorial page instead of opening the old pop-up window.

## Booking safety finding (reported separately from visual work)

A read-only review of the live booking path confirmed:
- **Paid checkout is intact**: Server-side pricing returns $70 (signed-in active/frozen members for their own seat only) and $95 (nonmembers and guest seats). Nonmembers can purchase without creating an account. Existing 6 paid reservations are intact. Confirmation emails and the success page display **Friday, December 18, 2026 at 5:30 PM ET**.
- **Material bypass found**: The included-seat database function (`reserve_event_seat`, used for included member rituals) does not check whether an event is included or free, and still falls back to matching by email address. A signed-in member calling it directly for `the-2027-blueprint` could receive a $0 paid ticket without paying.
- **Targeted fix included**: Add a server-side check inside `reserve_event_seat` rejecting any event that is not included (`is_included = true` and `member_price_cents = 0`) and removing the email-only fallback, without changing Stripe checkout or existing tickets.

## Technical details

- **Existing event preserved**: ID `231e6465-7831-4541-acab-c802134ba56a`, slug `the-2027-blueprint`, `starts_at = 2026-12-18 22:30:00+00`, `duration_minutes = 120`, prices `7000` / `9500`, capacity `24`. No duplicate record created.
- **Components & routing**:
  - Create a dedicated editorial view `src/components/events/BlueprintEventPage.tsx` rendered by `src/pages/EventPage.tsx` when `slug === "the-2027-blueprint"` (other events continue using `EventDetailView`).
  - Add `SEOHead` with the exact title (`The 2027 Blueprint | Vision Board Night at Storm Wellness Club`), meta description, canonical URL (`https://stormwellnessclub.com/events/the-2027-blueprint`), approved Open Graph image (`blueprint-2027-vision-board-cover.png`), and `Event` JSON-LD structured data (December 18, 5:30 PM to 7:30 PM EST, without exposing capacity/remaining counts).
  - Register `/events/the-2027-blueprint` in `src/App.tsx` (or prerender list) so build-time prerendering writes its own static HTML and social crawlers (email, SMS, Instagram, Facebook) see the event-specific title, description, and preview image.
  - Update `src/pages/EventsIndex.tsx` so `the-2027-blueprint` takes featured priority until `2026-12-19T00:30:00Z` (7:30 PM EST Dec 18), renders the exact approved featured copy, and links directly to `/events/the-2027-blueprint`.
- **Database migration**: Update `public.reserve_event_seat` to require `is_included = true AND coalesce(member_price_cents, 0) = 0` and match members strictly by `user_id`.
- **Verification**: Build check, desktop and mobile Playwright screenshots of `/events/the-2027-blueprint` and `/events`, date/copy/em-dash/pricing/no-seat-count audit, and read-only booking-path verification (no live charges or test customer reservations).