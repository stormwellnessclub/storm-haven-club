import { formatInTimeZone } from "date-fns-tz";
import { giftCardClosed, giftStillScheduled } from "../../supabase/functions/gift-card-buyer/rules";

const TZ = "America/Detroit";
export type BoughtGiftCard = {
  id: string;
  status: string;
  recipient_name: string;
  recipient_email: string;
  email_sent_at: string | null;
  scheduled_send_at: string | null;
  created_at: string;
};

const when = (iso: string) => formatInTimeZone(new Date(iso), TZ, "MMMM d 'at' h:mm a");

/** The truthful sending line for a gift the person bought, from the saved sending record only. */
export function giftEmailStatus(card: Pick<BoughtGiftCard, "status" | "recipient_email" | "email_sent_at" | "scheduled_send_at">, now = Date.now()) {
  if (card.email_sent_at) return { state: "sent" as const, line: `Email sent to ${card.recipient_email}`, when: when(card.email_sent_at) };
  if (giftStillScheduled(card, now) && card.scheduled_send_at)
    return { state: "scheduled" as const, line: `Email scheduled for ${card.recipient_email}`, when: when(card.scheduled_send_at) };
  return { state: "pending" as const, line: "Email not sent yet", when: null };
}

/** Gifts bought in the last 30 days that are still good, newest first, for the dashboard. */
export function recentBoughtGiftCards<T extends BoughtGiftCard>(cards: T[], now = Date.now(), days = 30, max = 3): T[] {
  const since = now - days * 24 * 60 * 60 * 1000;
  return cards
    .filter((c) => !giftCardClosed(c) && new Date(c.created_at).getTime() >= since)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, max);
}
