# Christmas gift-card email

## Goal
Prepare one intentional, story-led Christmas gift email for tonight, December 23, 2026 Michigan time. Show the owner the complete email preview before sending. This is email only, for members and non-members eligible to receive marketing emails.

## Design
- Use the Blueprint email approach: a considered visual story, not a flyer pasted into an email.
- Warm cream and deep chocolate, restrained gold accents, the real Storm Wellness Club logo, editorial serif lettering and generous space.
- A gift-card centerpiece leads into a short message and one clear gift-card button. Keep the pickup information easy to find.
- No stock or generated holiday scenes, decorative clutter, unapproved captions, fabricated gift-card photographs or new promotional prices.
- Design this campaign specifically without changing other campaign templates or public pages.

## Proposed wording for approval
Subject: A thoughtful gift, still in time for Christmas

Preview text: Storm Wellness Club gift cards, online or picked up in person.

Headline: There’s still time to give something thoughtful.

Body:
For someone you love, a little time to take care of themselves. Storm Wellness Club gift cards are available online, or you can stop in and pick one up in person before Christmas.

Pickup line:
Christmas Eve pickup: Thursday, December 24, 9 AM–1 PM.

Button: Choose a gift card

Destination: https://stormwellnessclub.com/shop#gift-cards

Use the club's standard sign-off and required marketing unsubscribe footer. All new wording remains a proposal until the owner approves it. Do not promise that online checkout arranges physical pickup; present online purchase and in-person pickup as separate options.

## Work order
1. Verify the live gift-card destination and available purchase choices without making a purchase. Do not advertise expired Seasonal Edit offers or unsupported gift uses.
2. Check the existing Campaign Studio marketing sender is configured and ready. Keep this promotion on its existing marketing sending path, not Lovable's app-email service. Check for any existing Christmas draft or send before creating one to prevent duplicates.
3. Prepare one campaign draft using the proposed wording and bespoke email-safe design, with email enabled and texts disabled. Use the members-and-non-members audience, deduplicate addresses, and retain opt-out, suppression and blocked-person checks.
4. Show the actual complete desktop and phone previews to the owner. Verify the logo, readable text, gift-card link and pickup hours. Do not send a customer email as a test.
5. Obtain approval of the finished preview and a separate explicit send instruction. Aim to send tonight after approval; if approval comes after tonight, reconfirm timing and date-sensitive wording rather than sending a stale message.
6. Send once through Campaign Studio from an authorized staff session, then check recorded sent, failed and skipped counts. Report provider acceptance separately from confirmed inbox delivery.

## Tracking and follow-up
- Retain per-recipient open and click tracking from the first send and gift-card purchase attribution in campaign results. Opens are signals, not proof someone read the message.
- Verify the gift-card link still lands on the correct section after tracking is applied.
- Check existing unfinished gift-card checkout follow-up coverage. Preserve existing approved behavior; propose any missing campaign-specific follow-up wording for approval before enabling it.
- Never send unapproved follow-ups, remind someone who already completed the relevant purchase, or repeat Christmas Eve pickup messaging after 1 PM December 24 Michigan time.
- Do not silently substitute a smaller engaged-only audience for the owner's selected members-and-non-members audience.

## Technical details
- The reviewed routes place gift cards at `/shop#gift-cards`; `/gift-cards` redirects there.
- Campaign Studio's reviewed sending code supports campaign-specific `custom_html`, applies campaign tracking, and uses `_shared/marketingEmail.ts` for the footer, one-click unsubscribe headers and suppression checks.
- Use the existing custom-email path for this campaign and preserve its required unsubscribe placeholder. No schema change, new email provider or general renderer redesign is planned.
- Check configured secrets by name only, never their values. The built-in app-email domain check returned no configured domain, but this promotion uses the separate existing Resend marketing code path; verify that path's readiness before sending.
- Exercise any changed logic with focused tests; check the running preview and latest build results. Deploy affected sending functions only if their code changes.

## Approval boundaries
Plan approval authorizes preparation of the draft and previews, not sending. Customer sends wait for approval of the finished email and an explicit send instruction. No public page changes, price changes, gift-card purchases, account changes or texts are included.
