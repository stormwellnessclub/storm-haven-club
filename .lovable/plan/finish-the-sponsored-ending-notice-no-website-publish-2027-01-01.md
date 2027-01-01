# Finish the sponsored-ending notice (no website publish)

## Where things stand (checked January 1, 2027, 4:11 AM Michigan time)

- The daily job `end-sponsored-memberships-daily` exists and is on (4:10 AM Michigan time in winter).
- The daily job `sponsored-ending-notice-daily` does not exist yet, and its notice records have not been created.
- Alise James: status is now **cancelled**, still marked sponsored, start April 18, 2026, end December 31, 2026, no saved subscriptions. The ending job's first scheduled run at 4:10 AM did this by itself; nobody ran it by hand.
- Sahar Durant: active, sponsored, no end date, saved yearly fee subscription; untouched.
- The source is at commit `89c67480` (team pages). Its database file `docs/staff-portal.sql` has not been applied and will not be applied in this step.

## Steps

1. Apply `docs/sponsored-ending-notice.sql` as a new database change, unchanged except that its last statement (the one that starts the daily schedule) is left out. The notice records, their access rules and the "who is due an email" rule go in exactly as written.
2. Make one small change to the `sponsored-ending-notice` function so it also recognises calls from Lovable's scheduler. The existing check for admins and internal calls stays. Wording, rules and duplicate protection are not touched.
3. Deploy `send-email` and `sponsored-ending-notice`.
4. Create the daily schedule with Lovable's scheduling tool: name `sponsored-ending-notice-daily`, once a day at 10 AM Michigan time in winter (11 AM in summer), calling `sponsored-ending-notice` with an empty request.
5. Confirm both daily jobs exist, and report Alise James's status again (read only).

## One thing to know

The email function now on main also contains the new "team login" email from the team-pages commit. Deploying it makes that email available but sends nothing: it only goes out when staff press the team-login button, which is not live until you publish.

## What will not happen

- The website is not published.
- `docs/staff-portal.sql` is not applied.
- Neither job is run by hand.
- Nobody is charged, refunded, cancelled, emailed or texted by me. No member dates are changed.

## What to expect afterwards

The notice job first runs by itself at the next 10 AM Michigan time. Nobody is due a notice right now: Alise is cancelled and Sahar has no end date, so that run sends nothing.

## Technical details

- Migration: contents of `docs/sponsored-ending-notice.sql` minus the trailing `SELECT cron.schedule(...)` block.
- `supabase/functions/sponsored-ending-notice/index.ts`: if `requireTrustedCaller` refuses the request, fall back to `authenticateCronRequest(req)` from `_shared/cron-auth.ts`; continue when either passes.
- Schedule: `supabase--create_http_schedule`, name `sponsored-ending-notice-daily`, cron `0 15 * * *`, target `sponsored-ending-notice`, body `{}`.
- Both functions deploy from the current source (`89c67480`). Compared with `de16f99a`, `send-email` gains one addition from the team-pages commit: the `team_login_ready` email type. It only sends when `send-team-login` asks for it, which is not deployed in this step.
- Commit the migration record and the function change; no publish.
