# Deploy only: redeploy ten payment functions

## What I checked

- The saved code is up to date and includes commit f0b0bf44 "Payment tracking: annual fees, refunds, billing dates, receipts and revenue areas".
- These same ten functions were already deployed from that commit earlier today, and all ten succeeded.
- Since then, nine of the ten are unchanged, and the shared code they use is unchanged.
- One differs: `stripe-payment` has 9 added lines from this morning's security fix (only staff can sell a guest pass below the listed price). That version is already live.

## What I will do

1. Confirm again that nothing has changed since this check. If any of the ten functions or their shared code changed, stop and tell you.
2. Deploy one at a time, in this order: stripe-webhook, stripe-payment, reconcile-billing, sync-revenue-ledger, pt-retry-installment, seasonal-class-checkout, charge-member-arrears, backfill-payment-history, backfill-dunning-state, stripe-failed-invoices.
3. If one fails, stop there, show you the exact error, and do not try to fix it.
4. List each function with its deploy result.

## What I will not do

- No code changes, no database migrations, no apply buttons.
- No function is called or run, so no charges, emails or texts happen.

## One thing to decide

`stripe-payment` will be deployed as it is now, which is f0b0bf44 plus the guest pass security fix. Deploying it exactly as it was at f0b0bf44 would remove that fix and reopen the issue. If you want that older version anyway, reject this plan and say so.

## Technical details

- Check before deploying: `git merge-base --is-ancestor f0b0bf44 HEAD`, clean working tree, and `git diff f0b0bf44 HEAD` limited to the ten function folders and `_shared` showing only the known `stripe-payment/index.ts` change.
- Deploys are sequential single-function calls so a failure stops the rest.
