// Personal short links for campaign texts, so a tap can be recorded before the person lands on the club page.
const SITE = "https://stormwellnessclub.com";
const CLUB_LINK = /https:\/\/(?:www\.)?stormwellnessclub\.com(?:\/[^\s<>]*)?/gi;

/** The one club link in a text, or null when there is none or more than one (then the text is sent as written). */
export function clubLinkIn(text: string): string | null {
  const found = String(text ?? "").match(CLUB_LINK) ?? [];
  if (found.length !== 1) return null;
  const url = found[0].replace(/[.,;:!?)]+$/, "");
  return url.startsWith(`${SITE}/go/`) ? null : url;
}

export const shortLink = (code: string) => `${SITE}/go/${code}`;

/** Swap the club link for the person's short link; anything else in the text is untouched. */
export function withPersonalLink(text: string, url: string, code: string, redirectEndpoint?: string): string {
  const target = redirectEndpoint ? `${redirectEndpoint}?t=sr&k=${code}` : shortLink(code);
  return /^[a-f0-9]{12}$/.test(code) ? text.replace(url, target) : text;
}

/** People to remind about an event: clicked or tapped a link to it, or started reserving, and hold no paid place. */
export function interestedEmails(
  clicks: Array<{ email?: string | null }>,
  taps: Array<{ email?: string | null }>,
  tickets: Array<{ status?: string | null; buyer_email?: string | null; attendee_email?: string | null }>,
): string[] {
  const n = (v: unknown) => String(v ?? "").trim().toLowerCase();
  const paid = new Set(tickets.filter((t) => t.status === "paid").flatMap((t) => [n(t.buyer_email), n(t.attendee_email)]).filter(Boolean));
  const all = [...clicks.map((c) => n(c.email)), ...taps.map((t) => n(t.email)), ...tickets.filter((t) => t.status !== "paid").map((t) => n(t.buyer_email))];
  return [...new Set(all.filter((e) => e && !paid.has(e)))];
}
