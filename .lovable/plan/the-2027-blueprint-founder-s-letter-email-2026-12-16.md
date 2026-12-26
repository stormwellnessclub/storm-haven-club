# The 2027 Blueprint: founder’s letter email

## Goal and timing
Prepare another marketing email for members and non-members for **Wednesday, December 16, 2026, at 10:00 AM America/Detroit** (15:00 UTC). Show the finished email preview before scheduling it. Approval of this plan authorizes preparation; the finished preview must be approved separately before the campaign is armed.

The text campaign is held until the owner provides her separate letter-style text. Do not write, send or schedule texts as part of this email task.

## Preserve the letter
Use the complete uploaded letter verbatim, in its original paragraph order, from “I want you to be as excited about the life you are living…” through “Storm / Founder, Storm Wellness Club.” Preserve all words, punctuation, event details and the “With love” signature. Use formatting to represent the supplied bold and italic emphasis, not literal Markdown characters.

Do not shorten the letter, rewrite it, insert a greeting, add a team signature, add event promises or change the owner’s first-person voice. Do not add captions, disclaimers, chapter labels or other unapproved visible wording. Required marketing unsubscribe information remains in the standard footer.

Proposed subject: **The 2027 Blueprint**. Proposed preheader, taken directly from the letter: **I would love for you to be part of this one.** Show both with the preview for approval.

## Picture-led story
Keep the email a readable editorial letter, not one large flyer. Use the approved Blueprint image collection; no generated or stock imagery, no lobby photograph and no new image lettering.

1. Open with the approved vision-board mock-up and the owner’s complete first sentence in prominent type. Do not use “her spark is back”; the owner rejected it for this email.
2. Let the reflection on growth, responsibilities, happiness and intention flow as readable paragraphs. Avoid inserting a picture between every paragraph.
3. Place “your brain believes what it repeats” before the paragraph beginning “My belief in the power of personalization…” to connect the image to habits and behavioral psychology.
4. Continue the community and year-ahead paragraphs without additional decorations.
5. After “I would love for you to be part of this one.”, show the owner’s event heading, “Design your year.”, date and location, then the reservation button and her signature. Do not repeat the opening vision-board image.

Use two pictures total, each once, with no captions. Keep the pictures and text in a single column on phones, with no sideways scrolling. Preserve image lettering and proportions; do not crop out quotes. Use restrained cream, deep brown/burgundy and gold, consistent with Campaign Studio’s email style.

Reservation button: **Discover the evening & reserve your place**.
Destination: **https://stormwellnessclub.com/events/the-2027-blueprint**.

## Audience and protections
Prepare two new email-only Campaign Studio campaigns: members and non-member accounts, consistent with the prior Blueprint campaign’s audience scope. Keep imported email-only lists outside this send unless the owner asks to include them. Leave existing campaigns untouched.

Before scheduling, read current audience eligibility and reservation records. Apply consent, unsubscribe, invalid-address and duplicate-address protections. Exclude paid Blueprint buyers and attendees as in the prior reservation campaign, so people already reserved do not receive another invitation to reserve. Verify no address receives this email twice across the two groups. Show eligible recipient counts after these checks rather than estimating them.

## Preview and approval
In build mode:
1. Prepare the full email with the exact letter and selected images.
2. Render it through Campaign Studio and show the owner the actual visual preview, with the subject and preheader, before scheduling.
3. Check phone and desktop layouts, all paragraphs, signature, image loading, reservation link and required unsubscribe footer. Do not send production messages as a test.
4. If any brand validation flags the owner’s supplied words, preserve them and report the conflict rather than silently rewriting the letter.
5. Obtain approval of the finished email. If the scheduled time has passed before approval, ask for a new time; do not send immediately instead.

## Scheduling and verification
After the finished preview is approved, schedule both email-only campaigns for December 16 at 10:00 AM Detroit time. Confirm each campaign’s saved status and time. Explain that 10 AM is the start time and large lists may finish in successive rounds.

Report the two campaign names, verified schedule, eligible audience counts and that texts remain on hold. Do not claim the email was sent merely because it was scheduled.

## Technical details
- Use Campaign Studio and its brand-locked renderer, not a new one-off sender.
- The inspected Campaign Studio scheduling flow uses `arm_marketing_campaign` and converts the chosen Detroit time with `fromZonedTime`.
- Before setting managed HTTP callbacks in build mode, call `supabase--rebind_secrets` with credential `cron_auth`, then follow the scheduling guidance returned. If repair fails, report the blocker; do not hand-author HTTP cron SQL.
- Use text blocks for the full owner signature; omit the standard signature block that would replace it with a team sign-off.
- Use existing image pointers with email-safe absolute HTTPS URLs and verify that they load publicly.
- Use the shared marketing footer and one-click unsubscribe path.
- Verify the existing paid-event exclusion and cross-audience deduplication before scheduling. Make a narrowly scoped correction only if required for this send, with a test for any changed audience rule.
- No changes to the public event page, reservations, prices, payment processing or database schema are planned.
