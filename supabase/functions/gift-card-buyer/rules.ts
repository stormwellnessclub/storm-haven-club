// What the person who bought a gift card may do with it from their own dashboard.
// Shared by the gift-card-buyer function and the app, so both give the same answer.
export const BUYER_SENDS_PER_DAY = 3;
export type BuyerAction = "download" | "send_recipient" | "send_me";
export type BuyerCard = {
  purchaser_user_id?: string | null;
  status?: string | null;
  payment_hold_reason?: string | null;
  email_sent_at?: string | null;
  scheduled_send_at?: string | null;
};

const CLOSED = new Set(["pending", "void", "voided", "cancelled", "canceled", "refunded"]);

/** A cancelled, refunded, unpaid or held gift card can't be downloaded or sent. */
export function giftCardClosed(card: BuyerCard): boolean {
  return CLOSED.has(String(card.status ?? "pending").toLowerCase()) || !!card.payment_hold_reason;
}

/** A gift still waiting for its chosen send date. */
export function giftStillScheduled(card: BuyerCard, now = Date.now()): boolean {
  if (card.email_sent_at) return false;
  return card.status === "scheduled" || (!!card.scheduled_send_at && new Date(card.scheduled_send_at).getTime() > now);
}

/** Why the buyer can't do this, or null when they can. Ownership is the linked account, never an email match. */
export function buyerActionBlock(
  card: BuyerCard | null | undefined, userId: string | null | undefined, action: BuyerAction, sendsToday = 0, now = Date.now(),
): string | null {
  if (!card || !userId || card.purchaser_user_id !== userId) return "This gift card isn't linked to your account.";
  if (giftCardClosed(card)) return "This gift card is no longer available.";
  if (action === "download") return null;
  if (action === "send_recipient" && giftStillScheduled(card, now)) return "This gift is scheduled and will be emailed on its send date.";
  if (sendsToday >= BUYER_SENDS_PER_DAY) return `This gift card has already been emailed ${BUYER_SENDS_PER_DAY} times today. Please try again tomorrow.`;
  return null;
}
