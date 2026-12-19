# Outdoor sauna seasonal closure

Keep **Private Outdoor Sauna** on the spa menu, without a booking button, and add a small note:

**Closed for the season.**

## Confirmed current state
- The live Private Outdoor Sauna service is active under Recovery.
- The spa menu renders bookable services through TreatmentRow; the bottom time finder offers Recovery treatments as selectable booking choices.
- Both the main Spa page and the classic Spa page can reopen a Recovery booking after sign-in using a saved booking link.

## Changes
1. Keep the outdoor sauna name, description, price and existing listing. Replace its customer booking action with the small closure note.
2. Remove it from the selectable treatments in the time finder and prevent saved outdoor-sauna booking links from reopening its booking window. Apply the same closure to the classic spa page and the shared customer booking window.
3. Leave indoor sauna, steam, other Recovery services, staff tools and existing appointments unchanged. Do not delete records, change prices, send messages or add a reopening date.

## Technical details
- Use one shared outdoor-sauna closure check for the menu, time finder and customer booking entry points, targeting the confirmed service ID `6ad8d0c5-5615-4cc2-b091-970339738500`.
- Keep this change in customer-facing presentation and booking-entry code; no database or availability edits are planned.

## Verification
- Check the main and classic spa menus: the listing remains with “Closed for the season.” and has no booking action.
- Check the time finder and a saved outdoor-sauna booking link: neither opens outdoor sauna booking.
- Check that another Recovery treatment still opens its normal booking window.
- Add a focused test for the service-specific closure rule and run the relevant tests and build checks.
