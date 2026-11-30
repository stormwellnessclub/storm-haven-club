# Mark member 30-session PT pack sold out

## What changes
- The member Semi-Private 30-session pack ($1,560) shows its price crossed off with "Sold out" on The Seasonal Edit page, same as the member 10 and 80 packs.
- Members can no longer buy it there. Non-member 30-session pack stays available.
- Anyone who already bought it keeps their sessions.

## Technical details
- Data change only: set `sold_out = true` on pt_packs row `0530fb7b-9692-4658-91c6-934a0da79558` (Black Friday Semi-Private 30 Sessions (Member)).
- Check the page shows it crossed off.
