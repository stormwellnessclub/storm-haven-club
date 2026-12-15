# Send the Round 3 announcement to all active members

## Change
- Change the scheduled Round 3 campaign from the Higher Self Society roster to all members whose membership status is active, including active members not already in the Society.
- Keep both email and text enabled, with the approved flyer, voting link, RSVP link and deadlines unchanged.
- Keep the send time at Wednesday, December 16, 2026, at 9:00 AM America/Detroit. Do not send it immediately.
- Leave today's Round 2 announcement unchanged.
- Honor email unsubscribes and text consent; do not bypass opt-outs.

## Verification
- Confirm the saved audience and both delivery channels.
- Confirm exactly one active Round 3 timer remains for tomorrow at 9:00 AM.
- Report the scheduled state, not delivery, before the send happens.

## Technical details
The verified campaign is `6f482833-3bec-4a67-b4c1-7d5e16d2fb77`, currently scheduled with `audience_key = hss_roster`. Use the existing `active_only` audience, which filters membership status to `active`; the separate `active_members` audience also includes frozen members and does not match this request. No code or schema changes are needed.
