// Spa credits are gift_cards rows issued from a cancelled spa appointment (service_label 'Spa credit').
export const SPA_CREDIT_LABEL = "Spa credit";

export interface SpaCreditLike { service_label?: string | null; status: string; balance_cents: number }

export function isSpaCredit(c: SpaCreditLike): boolean {
  return c.service_label === SPA_CREDIT_LABEL;
}

/** Credits the client can still use: spa credit, not void/redeemed, money left. */
export function usableSpaCredits<T extends SpaCreditLike>(cards: T[]): T[] {
  return cards.filter((c) => isSpaCredit(c) && c.status === "active" && c.balance_cents > 0);
}
