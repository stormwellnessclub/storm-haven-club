# Restore Klaudia's Monday hours for clients

## What I found
- Klaudia's Monday hours were saved as single days only: Nov 16 (10–12), Nov 23 (8–9, 11–12) and Nov 30 (8–10, 11:15–12:15). Nothing exists for Monday Dec 7 or later, so clients see no Monday times.
- Her Wednesday and Friday hours were saved on Nov 27 to repeat Dec 2–Dec 30, and Saturday through Jan 5. The Mondays saved that same day were set for Nov 30 only, so the repeat was most likely missed for Monday.
- Nothing was deleted: there are no Monday day-off exceptions, and the change history shows no removed Monday hours.

## Fix
1. Add Klaudia's latest Monday hours, **8:00–10:00 AM and 11:15 AM–12:15 PM**, repeating every Monday from Dec 7 through Dec 28, the same end date as her Wednesday and Friday hours. Clients can see them.
2. Check that the client request screen shows Klaudia's Monday times for Dec 7, and that a time it offers passes the request check.
3. Leave her other days, the Tuesday Dec 8 day off and Storm's hidden coverage unchanged. Nobody is contacted.

## Technical details
- Insert two `pt_trainer_availability` rows for instructor f8f47f6d-2657-4a73-9539-735812041f12: weekday 1, effective_start 2026-12-07, effective_end 2026-12-30, is_public true.
- Verify with the client available-times RPC for 2026-12-07 for both the single-trainer and all-trainer paths (codebase note #3).
