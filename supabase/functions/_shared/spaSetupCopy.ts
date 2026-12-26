// Wording and links for "finish your set-up so we can hold your appointment" messages.
// Pure (no network), shared by spa-setup-nudge and send-spa-reminders. The client wording is the
// owner's approved text; change it only with her approval.

export type SetupStatus = {
  appointment_id: string;
  user_id: string | null;
  client_name: string | null;
  first_name: string | null;
  email: string | null;
  phone: string | null;
  is_member: boolean;
  has_account: boolean;
  needs_waiver: boolean;
  needs_card: boolean;
  needs_intake: boolean;
  intake_kind: string | null;
  service_name: string;
  service_category: string | null;
  appointment_date: string;
  appointment_time: string;
  provider: string | null;
  status: string;
  setup_nudges: NudgeLogEntry[] | null;
};

export type NudgeKind = "manual" | "48h" | "24h" | "owner_alert";
export type NudgeLogEntry = {
  at: string; kind: NudgeKind; by?: string | null; missing: string[]; email: boolean; sms: boolean; note?: string | null;
};

export const SITE_URL = "https://stormwellnessclub.com";
const DETROIT = "America/Detroit";

export function hasMissing(s: SetupStatus): boolean {
  return !s.has_account || s.needs_waiver || s.needs_card || s.needs_intake;
}

/** Short labels for staff. */
export function missingLabels(s: SetupStatus): string[] {
  const out: string[] = [];
  if (!s.has_account) out.push("Account");
  if (s.needs_waiver) out.push("Waiver");
  if (s.needs_intake) out.push("Intake");
  if (s.needs_card) out.push("Card on file");
  return out;
}

function joinSteps(steps: string[]): string {
  return steps.length > 1 ? `${steps.slice(0, -1).join(", ")} and ${steps[steps.length - 1]}` : steps[0] ?? "";
}

/** Only the steps this client still needs, in the order they do them. */
export function stepsPhrase(s: SetupStatus, forEmail = false): string {
  const steps: string[] = [];
  if (!s.has_account) steps.push("set up your account");
  if (s.needs_waiver) steps.push("sign the waiver");
  if (s.needs_intake) steps.push(forEmail && s.intake_kind === "facial" ? "complete your facial intake" : "complete your intake");
  if (s.needs_card) steps.push("add a card on file");
  return joinSteps(steps);
}

/** "Customized Facial — 60" → "Customized Facial". */
export function serviceLabel(name: string): string {
  return String(name || "").replace(/\s+[—–-]\s+\d+\s*(min(utes)?)?\s*$/i, "").trim();
}

function detroitToday(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: DETROIT, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Stored date/time already describe Michigan wall time. */
export function whenPhrases(date: string, time: string, now: Date): { short: string; long: string } {
  const wall = new Date(`${date}T${time.length === 5 ? `${time}:00` : time}Z`);
  const part = (o: Intl.DateTimeFormatOptions) => wall.toLocaleDateString("en-US", { timeZone: "UTC", ...o });
  const clock = wall.toLocaleTimeString("en-US", { timeZone: "UTC", hour: "numeric", minute: "2-digit" });
  const days = Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${detroitToday(now)}T00:00:00Z`)) / 86_400_000);
  const lead = days === 0 ? "today, " : days === 1 ? "tomorrow, " : "on ";
  return {
    short: `${lead}${part({ weekday: "short" })} ${part({ month: "short" })} ${part({ day: "numeric" })} at ${clock}`,
    long: `${lead}${part({ weekday: "long" })}, ${part({ month: "long" })} ${part({ day: "numeric" })} at ${clock}`,
  };
}

/** One link: new clients create their account; a card-only gap opens payment methods; otherwise the booking. */
export function setupLink(s: SetupStatus): string {
  const area = s.is_member ? "/member" : "/portal";
  const booking = `${area}/bookings?intake=${s.appointment_id}`;
  if (!s.has_account) {
    const email = s.email ? `&email=${encodeURIComponent(s.email)}` : "";
    return `${SITE_URL}/auth?mode=signup${email}&redirect=${encodeURIComponent(`/portal/bookings?intake=${s.appointment_id}`)}`;
  }
  if (s.needs_card && !s.needs_waiver && !s.needs_intake) return `${SITE_URL}${area}/payment-methods`;
  return `${SITE_URL}${booking}`;
}

function buttonLabel(s: SetupStatus): string {
  if (!s.has_account) return "Set up my account";
  const only = [s.needs_waiver, s.needs_intake, s.needs_card].filter(Boolean).length === 1;
  if (only && s.needs_intake) return "Complete my intake";
  if (only && s.needs_card) return "Add my card";
  if (only && s.needs_waiver) return "Sign my waiver";
  return "Finish my set-up";
}

/** Variables for the client text (send-sms "spa-hold-setup") and email (send-email "spa_setup_reminder"). */
export function nudgeContent(s: SetupStatus, now: Date) {
  const when = whenPhrases(s.appointment_date, s.appointment_time, now);
  const service = serviceLabel(s.service_name);
  const link = setupLink(s);
  return {
    sms: { service, when: when.short, steps: stepsPhrase(s), link },
    email: {
      subject: `Please ${stepsPhrase(s)} to hold your ${s.intake_kind === "facial" ? "facial" : "appointment"}`,
      firstName: s.first_name ?? "",
      service,
      when: when.long,
      provider: s.provider ?? "",
      steps: stepsPhrase(s, true),
      buttonLabel: buttonLabel(s),
      url: link,
    },
  };
}

export function lastClientNudge(s: Pick<SetupStatus, "setup_nudges">): NudgeLogEntry | null {
  const sent = (s.setup_nudges ?? []).filter((n) => n.kind !== "owner_alert" && (n.email || n.sms));
  return sent.length ? sent[sent.length - 1] : null;
}

export function nudgeLogged(s: Pick<SetupStatus, "setup_nudges">, kind: NudgeKind): boolean {
  return (s.setup_nudges ?? []).some((n) => n.kind === kind);
}

/** Variables for the alert to the owner (staff-facing, not client wording). */
export function alertContent(s: SetupStatus, now: Date) {
  const when = whenPhrases(s.appointment_date, s.appointment_time, now);
  const last = lastClientNudge(s);
  return {
    client: s.client_name || "A client",
    service: serviceLabel(s.service_name),
    when: when.short,
    missing: missingLabels(s).join(", "),
    lastMessage: last ? last.at : null,
    url: `${SITE_URL}/admin/spa-management`,
  };
}
