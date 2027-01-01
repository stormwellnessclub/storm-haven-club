# Deploy sponsored-membership endings

Keep Alise James’s December 31, 2026 end date unchanged. The owner has confirmed that the missing reminder does not extend her membership; proceed past the earlier stop condition.

## Confirmed member list

Live records checked January 1, 2027:

| Member | Status | Subscription status | Start date | End date | Saved dues subscription | Saved annual-fee subscription |
| --- | --- | --- | --- | --- | --- | --- |
| Alise James | active | sponsored | April 18, 2026 | December 31, 2026 | None | None |
| Sahar Durant | active | sponsored | December 28, 2025 | None | None | sub_1SsjMZLyZrsSqLhsPcvRzlKH |

Alise is already marked sponsored, so no profile update is needed. Neither the ending function nor the notice table currently exists.

## Deployment order

1. Verify the working source still matches GitHub main commit `de16f99a`. Do not change application code.
2. Apply `docs/end-sponsored-memberships.sql` exactly as written as a new migration, skipping it only if already applied. Then apply `docs/sponsored-ending-notice.sql` exactly as written as a separate new migration.
3. Deploy `send-email` and `sponsored-ending-notice`.
4. Publish the website.
5. Verify both daily jobs exist: `end-sponsored-memberships-daily` and `sponsored-ending-notice-daily`. Confirm the function and notice table exist, and report deployment and publication results with the member list above.

## Expected effect and safeguards

December 31 is Alise’s last day of access. The first scheduled ending run will change her membership status to cancelled and record December 31 as her leaving date. Do not end it manually or change her dates.

Sahar has no end date and has a saved annual-fee subscription; the ending rule skips her.

Do not run either new job manually. Do not charge, refund, cancel a Stripe subscription, or send any email or text during deployment. The installed schedules will operate automatically afterward: expired eligible sponsored memberships end, and eligible future endings receive the scheduled notice.

## Technical details

The ending schedule is `10 9 * * *` (4:10 AM Detroit time in winter). The notice schedule is `0 15 * * *` (10 AM Detroit time in winter). Each runs once daily. Preserve both SQL files byte-for-byte and all existing code and member dates.
