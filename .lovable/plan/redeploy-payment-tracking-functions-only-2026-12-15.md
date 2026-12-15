# Redeploy payment-tracking functions only

## Verified code

Remote main and the current checkout both point to `f0b0bf44df1d2abc463e0f0bffbeeac8f7c5921c`, “Payment tracking: annual fees, refunds, billing dates, receipts and revenue areas”. The working tree is clean and all ten requested function entrypoints exist. No synchronization changes are currently necessary.

## Deployment steps

After approval, recheck main and the checkout before deployment. If they no longer match, stop and report the mismatch rather than changing code or switching versions.

Redeploy these functions exactly as written, one at a time in this order:

1. `stripe-webhook`
2. `stripe-payment`
3. `reconcile-billing`
4. `sync-revenue-ledger`
5. `pt-retry-installment`
6. `seasonal-class-checkout`
7. `charge-member-arrears`
8. `backfill-payment-history`
9. `backfill-dunning-state`
10. `stripe-failed-invoices`

Use the function deployment tool only. Do not edit code or configuration, create or run migrations, press Fix or Apply, publish the website, invoke functions, initiate payments, or run backfills.

If any deployment fails, stop immediately. Report the exact returned error, functions already deployed, and functions not attempted. Do not retry or fix the failure.

## Results

Return each function with its deployment result. Distinguish successful deployment from runtime verification: no function execution or payment testing is authorized.
