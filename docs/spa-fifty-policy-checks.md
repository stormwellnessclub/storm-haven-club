# Spa $50 policy verification — December 31, 2026

- Applied 0328 and 0329; verified deposit columns and $50 fees in Lovable Cloud. The migration tool repeated the pre-existing skipped 0204 warning; that unrelated entry was not replayed or modified.
- 43 Vitest checks passed: actual request SQL, ownership/direct-write protection, 24/8/2-hour windows, paid/unpaid/no-show amounts, card-only refunds, $50 hold/full option, capture verification, repeat confirmations, staff-only completion.
- 35 existing checkout/series Bun tests passed; no-show series sessions now return rather than consume.
- 40 edge-function tests passed: existing refund, saved-card, vouchers, booking notice, expiry and authorization rules, plus new fee/window/hold tests.
- Browser /tmp/browser/spa-fifty-policy/check.py: client early refund, reschedule with reload, gift-only credit on phone, Admin original appointment move, processing settlement remains pending, Front Desk and therapist availability share requests, 20h fee cancellation, 6h reschedule-only, 1h locked. All writes and functions intercepted.
- Browser /tmp/browser/spa-payment-choice/check.py: signed-in and guest $50/full selection reach the guarded checkout. Practice server responses intentionally stop before any PaymentIntent; phone dialog stays inside 390px. Screenshots use practice content.
- No real appointments, payments, refunds, emails or texts exercised. Live card collection/refund delivery deliberately not tested. Single Sculpt browser check /tmp/browser/spa-sculpt-hold/check.py also passed for both payment choices, retaining zone, first/returning visit and time; all payment attempts were blocked.
- Existing limitation unchanged: a settlement interrupted after its claim cannot resume automatically. Staff must not create another decision while it says processing.
