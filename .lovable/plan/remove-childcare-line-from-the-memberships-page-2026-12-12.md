# Remove Childcare line from the Memberships page

## What's wrong
When Kids Care sales were stopped, it was taken out of the footer, amenities and dashboard, but the Memberships page was missed. Each of the 4 membership boxes still ends with "Childcare · $75/month add-on (2 hrs/day, 4 days/week)".

## Change
- Remove the "Childcare" line from all 4 membership boxes. The "Classes" line below the benefits stays.
- Nothing else on the page changes. No prices, memberships or member records are touched, and no messages are sent.

## Check
- Open the Memberships page on desktop and phone and confirm no box mentions childcare.
- Search the rest of the public site for any other leftover "childcare / Kids Care" mentions and report them before removing anything else.

## Technical details
- `src/pages/Memberships.tsx`: delete the Childcare `<p>` (line ~281) and the `childcareNote` field from the tier type and the 4 tier objects.
