# Wind down Kids Care sales and public mentions

## What changes
1. **Expire old passes** — every Kids Care pass still marked "active" whose end date has passed gets marked expired (about 25 passes). Miriam Rizk's 2 current passes (Dec 22, Dec 25) and Jessica Dagenais's pass ending today stay as they are. Nothing is deleted, nobody is contacted, nobody is charged or refunded.
2. **Stop selling Kids Care** — remove the buy button on the member Kids Care page and the public Kids Care page, and turn off new Kids Care checkouts on the server so an old link can't start one. Parents with a current pass can still book and use their remaining sessions.
3. **Website footer** — remove the "Kids Care" hours block and the Kids Care link from the footer.
4. **Membership à la carte notice** — remove the Kids Care mention from the à la carte / membership benefits wording.
5. **Member dashboard** — remove the "Kids Care is open" banner and the "pass ended / renew" banner so members aren't told to buy.

Kept: the Kids Care page, child profiles, past bookings, waivers and staff admin screens (hidden or removed only if you ask).

## Technical details
- Data update: `class_passes` set `status='expired'` where `pass_type ilike 'kids_care%' and status='active' and expires_at < now()`.
- Footer: `src/components/Footer.tsx` (kidsCareHours block, nav link).
- Sales: `src/pages/member/KidsCare.tsx` handlePurchase/buy UI, `src/pages/KidsCare.tsx` CTAs, `stripe-payment` action `create_kids_care_checkout` returns a "no longer sold" refusal; also check `src/lib/stripeProducts.ts` and Book pages for purchase entry points.
- À la carte text: locate exact Kids Care line in `useUserMembership.ts` / `Amenities.tsx` and remove.
- Dashboard: remove `KidsCarePassEndedBanner` from `src/pages/member/Dashboard.tsx` and the "now open" notice (`HourRequestForm.tsx` / dashboard banner).
- Stop the daily pass-ending text/email job (`process-kids-care-pass-endings`) so it doesn't send "renew" messages; record in AGENTS.md and memory that Kids Care is no longer sold.
