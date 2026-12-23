# Cancel Miriam Rizk’s two Kids Care passes

## Confirmed account and passes

The owner confirmed Miriam Rizk, miriamrizk9@gmail.com.

Two Kids Care passes are still marked active:
- November 22 purchase: 15 visits remaining; its expiration date has already passed.
- November 25 purchase: 13 visits remaining; expires December 25.

Neither pass has future bookings. The owner reports that she already issued a refund.

## Change

1. Verify the existing pass deactivation rules and any related automatic actions before making the change.
2. Deactivate both identified Kids Care passes so neither can be used. Preserve their purchase records, remaining-visit history, children’s profiles and past bookings.
3. Leave all class passes, membership and other services unchanged.
4. Do not issue another refund, make a charge or send test messages.
5. Read both passes back and verify they are no longer usable. Report the two results separately.

## Technical details

- Account user ID: `28cd5568-0f21-4d7d-9088-2c48efad2a4c`.
- Pass IDs: `ade34bdd-357d-47a7-beb3-f5469b76e94c` and `8fe18477-92d2-4b6e-9e28-e3276d1c833d`.
- Use the existing inactive pass status supported by `class_passes` (the current enum has no cancelled status). Scope the change to these two IDs and this account, with `pass_type = 'kids_care'`.
- No schema or website changes are needed.

## Verification

Check that both passes have an inactive status and that no other passes or bookings changed. The already-issued refund is the owner’s report, not a payment verified by this plan.
