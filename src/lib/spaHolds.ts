import { format, parse, parseISO } from "date-fns";

export interface SpaHoldNudge { at: string; kind: string; missing?: string[]; email?: boolean; sms?: boolean; note?: string | null }

export interface SpaHoldRow {
  appointment_id: string;
  client_name: string | null;
  email: string | null;
  phone: string | null;
  has_account: boolean;
  needs_waiver: boolean;
  needs_card: boolean;
  needs_intake: boolean;
  service_name: string;
  appointment_date: string;
  appointment_time: string;
  provider: string | null;
  setup_nudges: SpaHoldNudge[] | null;
}

/** What the client still has to do, in staff words. */
export function holdMissing(r: Pick<SpaHoldRow, "has_account" | "needs_waiver" | "needs_card" | "needs_intake">): string[] {
  const out: string[] = [];
  if (!r.has_account) out.push("Account");
  if (r.needs_waiver) out.push("Waiver");
  if (r.needs_intake) out.push("Intake");
  if (r.needs_card) out.push("Card on file");
  return out;
}

/** Most recent set-up reminder that actually reached the client (alerts to the owner don't count). */
export function lastHoldReminder(r: Pick<SpaHoldRow, "setup_nudges">): SpaHoldNudge | null {
  const sent = (r.setup_nudges ?? []).filter((n) => n.kind !== "owner_alert" && (n.email || n.sms));
  return sent.length ? sent[sent.length - 1] : null;
}

export function holdWhen(date: string, time: string): string {
  const d = parse(date, "yyyy-MM-dd", new Date());
  const t = parse(time.slice(0, 5), "HH:mm", new Date());
  return `${format(d, "EEE MMM d")}, ${format(t, "h:mm a")}`;
}

export function holdReminderLabel(n: SpaHoldNudge | null): string {
  if (!n) return "No set-up reminder sent from this list yet";
  const how = [n.sms ? "text" : null, n.email ? "email" : null].filter(Boolean).join(" + ");
  return `Last reminder ${format(parseISO(n.at), "MMM d, h:mm a")} (${how})`;
}
