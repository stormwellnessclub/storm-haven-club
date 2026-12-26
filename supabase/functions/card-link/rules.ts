// Card-on-file reminders: the owner's approved wording and the checks that keep a link tied to one person.

/** Approved by the owner on December 26, 2026. Do not reword. */
export function cardLinkWording(firstName: string): string {
  return `Hi ${firstName}, please add a card on file for your personal training payments using the secure link below. Thank you, Storm Wellness Club.`;
}

export function cardLinkText(firstName: string, url: string): string {
  return `${cardLinkWording(firstName)}\n${url}`;
}

export function cardLinkUrl(token: string): string {
  return `https://stormwellnessclub.com/add-card?t=${encodeURIComponent(token)}`;
}

export function newToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

type RequestState = { claimed_at: string | null; completed_at: string | null; send_at: string };

/** A reminder goes out once: never again after it was claimed, and never once the card is saved. */
export function sendDecision(row: RequestState | null, now: Date): "send" | "missing" | "already_sent" | "finished" | "too_early" {
  if (!row) return "missing";
  if (row.completed_at) return "finished";
  if (row.claimed_at) return "already_sent";
  // The timer fires on the minute; allow a small clock difference but never a run hours early.
  if (new Date(row.send_at).getTime() - now.getTime() > 5 * 60 * 1000) return "too_early";
  return "send";
}

/** Opening a link only ever leads to the card page of the Stripe record stored with that link. */
export function openDecision(row: { stripe_customer_id: string; completed_at: string | null } | null): { go: "invalid" } | { go: "done" } | { go: "stripe"; customer: string } {
  if (!row || !/^cus_[A-Za-z0-9]+$/.test(row.stripe_customer_id)) return { go: "invalid" };
  if (row.completed_at) return { go: "done" };
  return { go: "stripe", customer: row.stripe_customer_id };
}
