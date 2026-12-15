# Make front desk payment failures easier to see

## What staff will see
- Show a moderately sized, high-contrast payment-failure notice near the top center of the screen instead of relying on a small corner message.
- Keep the notice visible for 10 seconds, with a close button so staff can dismiss it sooner.
- Keep the actual failure reason readable, wrapping longer messages rather than cutting them off.
- Also show the failure beside the payment controls until staff dismiss it or start their next payment attempt. No large pop-up or extra confirmation step.

## Scope
- Update payment-failure presentation in the shared front desk register, café checkout and spa checkout, and shared staff charge screens used by front desk.
- The register and café currently report payment failures through ordinary toast.error calls with no explicit duration. Spa checkout also reports processing failures this way. The shared notice settings do not currently specify a longer payment-failure duration or top-center placement.
- Keep existing success notices and non-payment alerts unchanged.
- Preserve the existing failure reason and distinguish an actual card decline from other processing errors. Do not label an uncertain payment outcome as a confirmed decline.

## Technical details
- Use one shared payment-failure presentation helper and a compact inline alert so affected screens stay consistent.
- Find the shared charge entry points used by front desk before editing, and apply the same presentation to their failure paths.
- Do not change Stripe calls, retry behavior, payment records, pricing, permissions, membership rules or saved-card handling. Do not add automatic retries.
- No database changes or migrations.

## Checks
- Exercise declined-payment responses in the running front desk screens with simulated responses, never a real charge.
- Verify the larger notice appears in the intended location, remains visible beyond the brief interval the owner reported, and can be dismissed.
- Verify the inline failure remains readable and clears on dismissal or the next attempt.
- Check narrow and desktop screens, long failure reasons, and successful-payment presentation without making real payments.