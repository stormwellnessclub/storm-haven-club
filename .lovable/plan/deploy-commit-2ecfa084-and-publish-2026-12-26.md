# Deploy commit 2ecfa084 and publish

## Confirmed scope
- Main, origin/main and the checked-out version were verified at `2ecfa08430f42ab47f7ea3b171347aedfb216306`; the working tree was clean.
- The currently published website is at `c1b7b6bb950ffa1beee51d718427c0a48d97d58d`.
- The owner approved publishing the two unpublished admin screen updates in the requested commit: cancellation wording explains that personal training billing stays in place, and cancellation errors no longer produce a false success confirmation.

## Steps
1. Recheck the commit and clean working tree immediately before deployment. Stop and report if they no longer match; do not switch versions or rewrite code.
2. Redeploy only `stripe-payment`, `stripe-webhook` and `admin-create-pt-payment-plan`, including their existing shared imports, from the requested commit. Record success or failure for each.
3. Check existing security scan results before publication. If a fresh scan is needed, run it without changing code or data. Report any critical findings and obtain the required decision before proceeding; do not fix or ignore findings.
4. Recheck the published version and unpublished differences. Publish the approved website changes only if no additional website changes have appeared. Ask before publishing any additional changes.
5. Report each function's deployment outcome and the website publication outcome. Distinguish publication requested from deployment completed.

## Verification and limits
- Use deployment receipts or available live deployment metadata to verify the source version of `stripe-payment` and `admin-create-pt-payment-plan` against the requested commit. If the tools cannot independently read the live source or its hash, explicitly say that successful deployment from the matching local commit is confirmed, but an independent live-source match cannot be confirmed.
- An existing function-check log reports a missing `npm:pdf-lib@1.17.1` dependency. Do not modify dependencies or code to address it. Report any resulting deployment failure instead of using another approach.
- Do not run any function against a real member or perform transaction tests.
- No code edits, database changes, migrations, client cancellations, charges, refunds, restarts, emails, texts or AI jobs.
