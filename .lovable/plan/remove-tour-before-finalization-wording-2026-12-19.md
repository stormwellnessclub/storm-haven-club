# Remove tour-before-finalization wording

## Scope
Remove the promises of a tour or private walkthrough, and wording that makes a visit necessary before membership or payment is finalized. Do not reply to Ashley or change her account.

## Website changes
1. On the application page, keep “We review every application personally and respond within 24–48 hours.” Remove the following private-walkthrough promise.
2. Keep “Select the tier that aligns with your wellness goals.” Remove the sentence saying nothing is finalized until approval and a club visit.
3. Remove “If approved, you'll complete this during your walkthrough.” from the founding-members description, preserving the rest of that description.
4. Remove “If approved, payment details will be finalized during your private walkthrough.”
5. In the FAQ, keep the application/review explanation and contact-within-48-hours wording, removing the tour scheduling and tour discussion promises.
6. Make the same removal in the membership page's search-engine FAQ wording.

Use the existing words only; add no replacement promises, policies, or marketing text. Leave prices, approval requirements, agreements, payment collection and benefits unchanged.

## Email review
The checked send-email file has no tour or walkthrough wording. Before making changes, search the other membership application and approval email templates for the same promises. Remove only matching tour-before-finalization wording if found; leave unrelated setup instructions intact. Send no emails or texts and preserve all historical messages.

## Verification
Search all related application, membership and FAQ content for remaining promises. Check the application and FAQ in the running preview, and verify the generated public-page wording reflects the removals. Check the project's build results. The published website receives the changes only after publishing.

## Technical details
Confirmed website matches are in src/pages/Apply.tsx, src/pages/FAQ.tsx and the membership FAQ structured data in src/pages/Memberships.tsx. Keep this a wording-only change; no database or billing changes.
