/** Owner-approved spa policy; shared with the browser. Money is in cents. */
export const SPA_CANCELLATION_FEE_CENTS = 5000;
export const SPA_CANCELLATION_NOTICE = 'Cancellation policy: Cancellations made less than 24 hours before your appointment carry a $50 cancellation fee. You may reschedule at no charge. Within 8 hours of your appointment, it may be rescheduled only. Within 2 hours of your appointment, or if you do not arrive, the $50 fee is forfeited.';
export const SPA_HOLD_NOTICE = 'Hold your appointment with $50. This is applied to your treatment total when you visit.';
export const SPA_FULL_PAYMENT_NOTICE = 'Pay in full today. Your payment includes the $50 cancellation fee described below.';
export const SPA_CANCELLATION_SMS = 'Reschedule up to 2 hrs before. Cancelling keeps a $50 fee.';
export function spaCancellationExempt(name: string) {
  return /red\s*light|ice\s*bed|dry\s*cryo|zerobody\s*cryo|zero\s*body\s*cryo/i.test(name || '');
}
export function spaCancellationWindow(startMs: number, nowMs: number) {
  const hours = (startMs - nowMs) / 3600000;
  if (hours >= 24) return 'free' as const;
  if (hours >= 8) return 'fee' as const;
  if (hours > 2) return 'reschedule_only' as const;
  return 'locked' as const;
}
/** Never take more than the uncovered treatment balance. Fully covered appointments save a card only. */
export function spaBookingCollection(uncoveredCents: number, choice: 'deposit'|'full', exempt: boolean) {
  const balance = Math.max(0, Math.round(uncoveredCents));
  const deposit = choice === 'deposit' && !exempt ? Math.min(balance, SPA_CANCELLATION_FEE_CENTS) : 0;
  return { amountCents: deposit || balance, depositCents: deposit, remainingCents: balance - (deposit || balance) };
}
/** Keep $50 at most, plus the original card processing fee; never make a negative refund. */
export function spaFeeRefund(chargedCents: number, originalChargedCents = chargedCents) {
  const held = Math.max(0, Math.round(chargedCents));
  const cancellationFeeCents = Math.min(held, SPA_CANCELLATION_FEE_CENTS);
  const processingFeeCents = Math.min(Math.max(held - cancellationFeeCents, 0), Math.round(Math.max(originalChargedCents, 0) * .029) + 30);
  return { cancellationFeeCents, processingFeeCents, refundCents: Math.max(held - cancellationFeeCents - processingFeeCents, 0) };
}
