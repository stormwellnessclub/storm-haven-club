import type { FigureDay, MetricKey } from "@/lib/founderOffice";
import { plural } from "@/lib/founder";

/** Every list the database can open (founder_records in migration 0316). A number on the dashboard names one of these and its days. */
export const RECORDS = {
  classes: { name: "Classes", one: "class place filled", many: "class places filled", page: "/admin/class-schedules", open: "Class schedules", dated: true },
  spa: { name: "Spa appointments", one: "spa appointment", many: "spa appointments", page: "/admin/appointments", open: "Spa appointments", dated: true },
  training: { name: "Training sessions", one: "training session", many: "training sessions", page: "/admin/pt/schedule", open: "Training schedule", dated: true },
  booked: { name: "Booked in", one: "place booked", many: "places booked", page: "/admin/class-schedules", open: "Class schedules", dated: true },
  cafe: { name: "Café orders", one: "order", many: "orders", page: "/admin/cafe", open: "The café", dated: true },
  money: { name: "Money earned", one: "line", many: "lines", page: "/admin/reports", open: "The sales report", dated: true },
  refunds: { name: "Refunds and disputes", one: "refund or dispute", many: "refunds and disputes", page: "/admin/reports", open: "The sales report", dated: true },
  visits: { name: "Member check-ins", one: "check-in", many: "check-ins", page: "/admin/check-in-history", open: "Check-in history", dated: true },
  members: { name: "Active members", one: "active member", many: "active members", page: "/admin/members", open: "Members", dated: false },
  applications: { name: "Applications", one: "application", many: "applications", page: "/admin/applications", open: "Applications", dated: true },
  applications_waiting: { name: "Applications waiting", one: "application waiting", many: "applications waiting", page: "/admin/applications?tab=pending", open: "Applications", dated: false },
  invitations: { name: "Invitation requests", one: "request", many: "requests", page: "/admin/membership-invitations", open: "Invitation requests", dated: true },
  freezes: { name: "Membership freezes", one: "freeze", many: "freezes", page: "/admin/freeze-requests", open: "Freeze requests", dated: true },
  cancellations: { name: "Cancelled memberships", one: "cancellation", many: "cancellations", page: "/admin/cancelled-members", open: "Cancelled members", dated: true },
  failed_payments: { name: "Payments that did not go through", one: "payment", many: "payments", page: "/admin/payments/failed-history?range=all", open: "Failed payments", dated: false },
  packages: { name: "Training packages sold", one: "package", many: "packages", page: "/admin/pt/packages", open: "Training packages", dated: true },
  recovery: { name: "Recovery visits", one: "recovery visit", many: "recovery visits", page: "/admin/check-in-history", open: "Check-in history", dated: true },
  guests: { name: "Guest visits", one: "guest visit", many: "guest visits", page: "/admin/guest-passes", open: "Guest passes", dated: true },
  tickets: { name: "Event tickets", one: "ticket", many: "tickets", page: "/events-portal/events", open: "The Events portal", dated: true },
  private_requests: { name: "Private event requests", one: "request", many: "requests", page: "/admin/private-events?tab=requests", open: "Private events", dated: true },
  retail: { name: "Storm Shop orders", one: "order", many: "orders", page: "/admin/merch", open: "Storm Shop", dated: true },
  campaigns: { name: "Campaigns sent", one: "campaign", many: "campaigns", page: "/admin/campaign-studio", open: "Campaign Studio", dated: true },
  shifts: { name: "Staff shifts", one: "shift", many: "shifts", page: "/admin/staff-schedule", open: "The staff schedule", dated: true },
  handoffs: { name: "With your assistant", one: "open task", many: "open tasks", page: "/admin/founder?page=assistant", open: "My assistant", dated: false },
  agent_jobs: { name: "Agent work", one: "job", many: "jobs", page: "/admin/founder?page=team", open: "Agents", dated: true },
} as const satisfies Record<string, { name: string; one: string; many: string; page: string; open: string; dated: boolean }>;
export type RecordKey = keyof typeof RECORDS;
export const isRecord = (k: string | null | undefined): k is RecordKey => !!k && Object.prototype.hasOwnProperty.call(RECORDS, k);

export type RecordRow = { id: string; day: string | null; start: number | null; title: string | null; who: string | null; detail: string | null; state: string | null; n: number; places: number | null; cents: number | null; link: string | null };
export type RecordList = { what: RecordKey; from: string; to: string; read_at: string; count: number; n: number; places: number; cents: number | null; rows: RecordRow[] };

export const dollars = (cents: number) => `${cents < 0 ? "-" : ""}$${(Math.abs(cents) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** The total of a list, said the same way as the number it was opened from. */
export function recordTotal(r: RecordList) {
  const w = RECORDS[r.what];
  if (r.what === "classes") return r.places ? `${r.n} of ${plural(r.places, "place")} filled, ${Math.round((100 * r.n) / r.places)}%, in ${plural(r.count, "class", "classes")}` : `${plural(r.count, "class", "classes")}, no places open`;
  if (r.what === "money" || r.what === "refunds") return `${dollars(r.cents ?? 0)} in ${plural(r.count, w.one, w.many)}`;
  return plural(r.n, w.one, w.many);
}
/** The full page in admin, opened on the same days where that page can take them. */
export function recordPage(k: RecordKey, from: string, to: string) {
  if (k === "money" || k === "refunds") return `/admin/reports?report=daily-sales-breakdown&from=${from}&to=${to}`;
  if (k === "visits") return `/admin/check-in-history?type=member&from=${from}&to=${to}`;
  if (k === "recovery") return `/admin/check-in-history?from=${from}&to=${to}`;
  if (["spa", "training", "shifts"].includes(k)) return `${RECORDS[k].page}?date=${to}`;
  return RECORDS[k].page;
}
/** Words typed in the box above a list. */
export function findRecords(rows: RecordRow[], text: string) {
  const w = text.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return w.length ? rows.filter((r) => { const s = `${r.title ?? ""} ${r.who ?? ""} ${r.detail ?? ""} ${r.state ?? ""}`.toLowerCase(); return w.every((x) => s.includes(x)); }) : rows;
}
/** Does this list add up to the figure for the same days? Used by the panel, so a mismatch is said out loud and never hidden. */
export function agrees(k: MetricKey, r: RecordList, days: FigureDay[]): boolean | null {
  const l = days.filter((d) => d.day >= r.from && d.day <= r.to), span = Math.round((Date.parse(`${r.to}T12:00:00Z`) - Date.parse(`${r.from}T12:00:00Z`)) / 864e5) + 1;
  if (l.length !== span) return null;
  const sum = (f: (d: FigureDay) => number) => l.reduce((n, d) => n + Number(f(d)), 0);
  if (k === "classes") return sum((d) => d.booked) === r.n && sum((d) => d.places) === r.places;
  if (k === "money") return sum((d) => d.money_cents) === (r.cents ?? 0);
  return sum((d) => d[k]) === r.n;
}

/* ------------------------------------------------------------ system health */
export type HealthPart = { key: string; last: string | null; n: number | null; bad?: number; state: "ok" | "look" | "empty" | "error" | "paused"; quiet?: number | null; why?: string | null };
export type HealthCheck = { key: string; n: number | null; why?: string | null };
export type Health = { at: string; parts: HealthPart[]; checks: HealthCheck[]; problems: { at: string; what: string; where: string }[] };
export const HEALTH_STATE: Record<HealthPart["state"], string> = { ok: "Connected", look: "Worth a look", empty: "Nothing recorded yet", error: "Not connected", paused: "Paused" };
export const DEPARTMENTS_HEALTH: { name: string; keys: RecordKey[] }[] = [
  { name: "Memberships", keys: ["members", "applications", "invitations", "freezes", "cancellations"] }, { name: "Spa Aella and recovery", keys: ["spa", "recovery"] }, { name: "Classes", keys: ["classes"] },
  { name: "Personal training", keys: ["training", "packages"] }, { name: "Storm Café and shop", keys: ["cafe", "retail"] }, { name: "Money", keys: ["money"] }, { name: "Front desk and guests", keys: ["visits", "guests"] },
  { name: "Events", keys: ["tickets", "private_requests"] }, { name: "Marketing", keys: ["campaigns"] }, { name: "Team", keys: ["shifts", "handoffs"] },
];
export const LINKS_HEALTH: Record<string, { name: string; what: string }> = {
  stripe: { name: "Stripe", what: "payment update" }, email: { name: "Email", what: "email" }, text: { name: "Texts", what: "text" }, checks: { name: "Daily checks", what: "check" },
};
export const CHECKS_HEALTH: Record<string, { good: string; bad: (n: number) => string; help: string }> = {
  class_counts: { good: "Class counts match their bookings", bad: (n) => `${plural(n, "class", "classes")} ${n === 1 ? "shows" : "show"} a different count than the bookings`, help: "Open the class roster to see who is really booked." },
  cafe_twice: { good: "No café payment is on two orders", bad: (n) => `${plural(n, "café payment")} ${n === 1 ? "is" : "are"} on more than one order`, help: "The same sale may be counted twice in café orders. Money is counted separately, from Stripe." },
  spa_open: { good: "Every past spa visit is closed out", bad: (n) => `${plural(n, "past spa visit")} ${n === 1 ? "was" : "were"} never marked finished or cancelled`, help: "They count as appointments until someone closes them." },
  visits_twice: { good: "No check-in looks doubled", bad: (n) => `${plural(n, "check-in")} came within five minutes of another by the same member`, help: "A double scan makes the check-in number a little high." },
};
/** One line for the top of the page. */
export function healthLine(h: Health) {
  const bad = h.parts.filter((p) => p.state === "error").length, look = h.parts.filter((p) => p.state === "look").length + h.checks.filter((c) => c.n == null || c.n > 0).length;
  return bad ? `${plural(bad, "part")} ${bad === 1 ? "isn’t" : "aren’t"} connected${look ? `, and ${plural(look, "thing")} ${look === 1 ? "is" : "are"} worth a look` : ""}.` : look ? `Everything answers. ${plural(look, "thing")} ${look === 1 ? "is" : "are"} worth a look.` : "Everything is connected and up to date.";
}
