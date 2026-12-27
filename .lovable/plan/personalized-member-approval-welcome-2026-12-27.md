# Personalized member approval welcome

## Goal
Create one editorial email: a personal approval letter followed by a photo-led first-visit walkthrough and clear activation steps. The owner reviews and edits every welcome before sending. No automatic personalized sends.

## Email experience
1. Real club logo, clean cream-and-brown styling, and a personal greeting.
2. A short approval letter connecting the applicant’s stated interests and goals to life at Storm Wellness Club, without repeating their application like a questionnaire.
3. Arrival at the club: real entrance/lobby imagery, meeting the team, and being shown around on their first visit. Do not make a tour or visit a condition before membership or payment is finalized.
4. Two or three visual sections suggesting a first-day rhythm around their interests: movement, recovery, care, café or community as appropriate. This is inspiration, not a reservation or guaranteed itinerary.
5. A separate “before you come in” section with the correct activation instructions and one primary next-step button. Always say “Membership Agreement,” never “new Membership Agreement.”
6. A warm team closing. All copy is draft until the owner approves it.

## Personalization boundaries
- Use relevant goals, selected services, motivations and lifestyle answers from the application, plus the selected membership tier.
- Do not invent preferences or imply staff personally evaluated statements they did not review.
- Do not quote sensitive personal answers, health details, payment information or private notes into the email. Minimize information supplied to AI; let the owner review the personalization inputs.
- Use verified club offerings and membership inclusions. Clearly distinguish included benefits from separately priced or advance-booking services.
- Use real club photographs only. No generated or stock imagery.
- Give applicants with sparse historical answers a graceful, accurate welcome rather than making up details.

## Approval and review flow
- Extend the existing personalized-letter entry point into a complete visual email preview with editable subject, opening letter and walkthrough sections.
- Show desktop and phone previews using the same rendering that will be sent.
- Drafting and previewing must not approve an application, activate membership, charge a card, or send an email.
- The explicit final approval-and-send action must save approval successfully before sending a message claiming approval. If sending fails, keep approval intact and offer a send-only retry; never repeat approval or payment.
- Send this combined welcome instead of a second standard approval email on the chosen flow. Preserve explicit email suppression and support approved members without duplicating messages.
- Preserve the actual start-date/deadline handling for ordinary approvals, locked dates and already-active members. Do not change billing, agreement enforcement or membership eligibility.

## Technical implementation
- Existing code provides a personalized letter editor in `PersonalizedLetterModal`, generation through `generate-approval-letter`, and paragraph-only rendering under `approval_letter_personalized` in `send-email`. The standard approval path separately invokes `approval_with_deadline`.
- Refactor the relevant approval paths to share one reviewed welcome payload and one send result, including existing-member and bulk paths; a bulk action must not bypass individual review.
- Replace paragraph-only rendering for this welcome with structured, escaped sections and email-compatible inline styling. Reuse the project’s established email service and footer handling; do not set up a parallel sender or marketing campaign.
- Use approved club content for factual sections; AI drafts only bounded personal prose. Before changing Gateway calls, consult the required AI Gateway SDK guide and use `@lovable.dev/ai-gateway`.
- Keep staff authorization, server-side input validation, recipient checks and event-derived duplicate protection. Read application data by authorized application ID rather than trusting arbitrary client-supplied facts.
- Preserve existing history and track the approved payload, send status and supported delivery/open/click results. Do not label an unconfirmed send as successful.
- Follow-up must be based on unfinished activation, reuse existing reminder mechanisms where appropriate, stop on completion and avoid duplicates. Any new follow-up wording or timing requires owner approval before enabling it.
- Inspect current storage and email history capabilities before deciding whether any additional persisted draft fields are necessary. No unrelated schema changes.

## Checks
- First create preview examples using fictional applicants, including class-focused, strength/recovery-focused and sparse-answer cases. No real applicant sends or charges as tests.
- Check visual layout at desktop and phone sizes, with images disabled, long names and long application answers.
- Test approval failure, send failure after approval, send-only retry, repeated clicks, email suppression and each approval/start-date variant.
- Verify the saved document and signing requirements are unchanged, the correct next-step link is present, and one welcome is sent only after explicit review.
- Run relevant tests and check build results; deploy changed email functions only when implementing the approved plan. Do not publish the website or send actual welcome emails during preview preparation.

## Approval milestone
Present the full sample email for design and wording approval before enabling this welcome for future member approvals. Each real welcome will still require individual review before sending.
