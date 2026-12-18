/** Opt-in per-campaign exclusion encoded in event_tag; ordinary event tags stay unchanged. */
export function excludedEventSlug(tag: unknown): string | null {
  const match = String(tag ?? "").match(/^exclude-paid:([a-z0-9-]+)(?:;sms-include-active)?$/);
  return match?.[1] ?? null;
}
/** Explicit owner choice: prioritize active members in texts, including reserved members. */
export function includesActiveMemberTexts(tag: unknown): boolean {
  return /^exclude-paid:[a-z0-9-]+;sms-include-active$/.test(String(tag ?? ""));
}
export function withActiveMemberTexts<T extends { email: string }>(people: T[], activeMembers: T[]): T[] {
  const byEmail = new Map<string, T>();
  for (const person of [...activeMembers, ...people]) {
    const key = person.email.trim().toLowerCase();
    if (key && !byEmail.has(key)) byEmail.set(key, person);
  }
  return [...byEmail.values()];
}
const email = (v: unknown) => String(v ?? "").trim().toLowerCase();
export function withoutPaidEventPeople<T extends { user_id?: string | null; email: string }>(people: T[], tickets: Array<{ user_id?: string | null; buyer_email?: string | null; attendee_email?: string | null }>): T[] {
  const users = new Set(tickets.map(t => t.user_id).filter(Boolean));
  const emails = new Set(tickets.flatMap(t => [email(t.buyer_email), email(t.attendee_email)]).filter(Boolean));
  return people.filter(p => !(p.user_id && users.has(p.user_id)) && !emails.has(email(p.email)));
}
