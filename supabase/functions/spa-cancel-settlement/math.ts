// Pure money rules for settling a spa cancellation made with 24+ hours' notice.

/** Card processing fee the club keeps on a refund: 2.9% + $0.30 of the amount charged. */
export function refundFeeCents(chargedCents: number): number {
  if (chargedCents <= 0) return 0;
  return Math.min(chargedCents, Math.round(chargedCents * 0.029) + 30);
}

/** What goes back to the card: the amount still on the charge minus the processing fee. */
export function refundCents(chargedCents: number): number {
  return Math.max(chargedCents - refundFeeCents(chargedCents), 0);
}

/** Cancellations need 24 hours' notice (Detroit time) to qualify for a refund or credit. */
export function hasFullNotice(startMs: number, cancelledMs: number): boolean {
  return startMs - cancelledMs >= 24 * 3600 * 1000;
}
