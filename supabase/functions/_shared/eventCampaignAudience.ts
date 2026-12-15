/** Opt-in per-campaign exclusion encoded in event_tag; ordinary event tags stay unchanged. */
export function excludedEventSlug(tag: unknown): string | null {
  const match = String(tag ?? "").match(/^exclude-paid:([a-z0-9-]+)$/);
  return match?.[1] ?? null;
}
const email = (v: unknown) => String(v ?? "").trim().toLowerCase();
export function withoutPaidEventPeople<T extends { user_id?: string | null; email: string }>(people: T[], tickets: Array<{ user_id?: string | null; buyer_email?: string | null; attendee_email?: string | null }>): T[] {
  const users = new Set(tickets.map(t => t.user_id).filter(Boolean));
  const emails = new Set(tickets.flatMap(t => [email(t.buyer_email), email(t.attendee_email)]).filter(Boolean));
  return people.filter(p => !(p.user_id && users.has(p.user_id)) && !emails.has(email(p.email)));
}
