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

/**
 * Who may settle what. Credit is allowed at any notice. A card refund needs 24+ hours' notice,
 * or a staff override with a written reason (at least 3 characters) when the cancel was late.
 * Returns an error message, or null when allowed.
 */
export function settlementBlock(action: "refund" | "credit", fullNotice: boolean, override: boolean, reason: string | undefined): string | null {
  if (action === "credit" || fullNotice) return null;
  if (!override) return "This was cancelled within 24 hours. Turn on the late-cancel override to refund.";
  if ((reason ?? "").trim().length < 3) return "Write a short reason for the override.";
  return null;
}
