# Load Marwa's reapplication and stop blocking reapplications

## What happens
1. Marwa Alsaid: put the answers she sent today (Dec 4, including Nasreen as her referral) into her application, so Applications shows them. Her Dec 2 application is kept in its history, not deleted.
2. Going forward: when someone with a pending application applies again, the form saves their new answers onto their pending application (newest answers win, old ones kept in history) instead of refusing them and showing a fake success.
3. Real double taps (same answers within a few minutes) still count as one application, so duplicates don't come back.
4. Staff see a small "Reapplied Dec 4" note on that application.

Nobody gets emailed, texted or charged by this change.

## Technical details
- Data fix: update membership_applications 2c977b7a… from the latest application_submit_attempts payload for marwaalta91@gmail.com; store prior values in application_status_history / a note.
- Submit path (src/pages/Apply.tsx + submit function/RPC): on the pending-email unique-index conflict, update the existing pending row with the new payload and set a reapplied_at marker instead of swallowing the error; keep the unique index.
- Test: reapply with a pending email updates the row; identical resubmit within minutes is a no-op.
- Update the AGENTS.md rule on "one pending application per email".
