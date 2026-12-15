# Spa cancel/reschedule: no credit talk when nothing was paid

## What I found
- Only one spa credit has ever been issued from a cancellation: Rayann Haidar, $156.40, for a Lymph & Flow Massage she paid by card ($161.39 charged). It was a real payment, and she used the credit on Dec 4. The only other settlement was a card refund to a paying guest. No unpaid client has ever been given credit.
- The system already refuses to create a credit when nothing was paid, and the "Keep as credit" button only appears when money was collected.
- The problem is the wording. For every late cancellation, paid or not, the panel says "Policy is a full charge. You can still give spa credit, reschedule, or refund", and the message preview always mentions "$0.00 in spa credit". That makes staff think a credit is being offered.

## Changes
1. Unpaid bookings (no card payment, desk payment, gift card or voucher): the panel says "Nothing was paid on this booking, so there's nothing to refund or credit." Buttons: Cancel appointment, Reschedule instead, and for late cancels, Cancel & charge per policy.
2. The "you can still give spa credit" line appears only when something was paid.
3. The client message preview names only what they will actually get (refund, credit, or just the cancellation). Never a $0 credit.
4. Applies to every spa service (massage, facial, wraps, Aella), since they all use the same panel.
5. Nothing changes for paid bookings, refunds or existing records, and no messages are sent.

## Check
- Open the cancel panel in the preview for an unpaid appointment and for a paid one, and confirm the wording and buttons.
- Add a small test: unpaid means no credit option.

## Technical details
- `src/components/admin/spa/SpaCancelSettlementPanel.tsx`: compute `hasMoney = canRefund || canCredit`; gate the late-policy credit line, the notify example and the credit wording on it; show the "nothing paid" note when `!hasMoney && !stripeLookupFailed`.
- The server guard in `spa-cancel-settlement` (`canCredit` requires paid > 0 or gift > 0) is already correct and stays unchanged.
