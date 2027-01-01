# Deploy commit 846381e9 (no code changes)

## What I confirmed (read only)

- The project is on commit 846381e9 ("Call the yearly fee the Initiation Fee everywhere"), the latest on main, with no unsaved changes.
- `docs/member-cancellation-records.sql` is present (45 lines). It creates the table, its access rule and one trigger. It removes no data, starts no schedule and sends nothing.
- The table `member_cancellation_records` does not exist in the database yet.
- The three functions `stripe-webhook`, `send-email` and `serve-static` are present in this commit.

## Steps, in this order

1. Apply `docs/member-cancellation-records.sql` to the database as a new migration, byte for byte from the file, with no rewording.
   - If the database tool also has to apply any earlier change that is still waiting, I will tell you exactly which.
   - If it fails, I stop here and report the error. Nothing after it runs.
2. Deploy the functions `stripe-webhook`, `send-email` and `serve-static` from the unchanged commit.
   - Deploying does not run them. I will not call any of them.
3. Check for open critical security findings, then publish the website.
   - If a critical finding blocks publishing, I will tell you which one instead of working around it.
4. Confirm and report:
   - the table `member_cancellation_records` exists with row level security on, and which access rule it has
   - each of the three functions deployed, or the exact error
   - publishing was requested, with the site address (going live usually takes a minute or a few more on your own domain)

## What I will not do

- No code changes.
- No email job, no schedules turned on.
- No charge, refund, cancellation or message to anyone, in Stripe or in the app.

## Technical details

- Migration applied with the migration tool using `source_path: docs/member-cancellation-records.sql`.
- The only bookkeeping change to the project is the new migration file and the regenerated database types that the tool writes; these are committed afterward.
- Verification query reads `pg_class.relrowsecurity` and `pg_policies` for `public.member_cancellation_records`.
