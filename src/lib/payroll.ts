// Payroll period math. Sources come from admin_payroll_sources; pay settings
// from payroll_pay_settings. Overtime = hours over 40 in a Mon–Sun Detroit week.

export type PayrollSource = { person_key: string; person_name: string; source: "shift" | "spa" | "pt" | "class"; detail: any };
export type PaySettings = {
  person_key: string;
  per_pt_session?: number | null;
  spa_service_rate?: number | null;
  spa_turnover_rate?: number | null;
  gusto_employee_id?: string | null;
};

export type PayrollLine = {
  person_key: string;
  name: string;
  departments: string[];
  regularHours: number;
  overtimeHours: number;
  hourlyRate: number | null;
  openShifts: number;
  spaServices: number;
  spaServiceMinutes: number;
  spaTurnoverMinutes: number;
  spaPay: number;
  /** Card, Clover and other tips the club still owes. Never part of gross. */
  tipsOwed: number;
  /** Cash tips already in the therapist's hands. Shown, never paid. */
  cashTips: number;
  ptSessions: number;
  ptUnconfirmed: number;
  ptNoShows: number;
  ptPay: number;
  classes: number;
  classPay: number;
  /** Classes settled earlier on Instructor Pay. Shown, never paid again. */
  classAlreadyPaid: number;
  grossPay: number;
  gustoEmployeeId: string | null;
  missingRate: boolean;
  needsAttention: boolean;
};

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** A rate of 0 or blank means nobody has entered it yet, not "works for free". */
export const positiveRate = (v: unknown): number | null => {
  const n = Number(v);
  return v == null || v === "" || !Number.isFinite(n) || n <= 0 ? null : n;
};

/* ------------------------------------------------------------- pay periods */

/** Two-week pay cycle, anchored to Mon Jul 13 2026. */
const PAY_CYCLE_ANCHOR = Date.UTC(2026, 6, 13);
const DAY = 86_400_000;
export const detroitToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Detroit" });

/** Pay period as YYYY-MM-DD dates. 0 = the one containing today, -1 = the last finished one. */
export function payPeriod(offset: number, today = detroitToday()) {
  const idx = Math.floor((Date.parse(`${today}T00:00:00Z`) - PAY_CYCLE_ANCHOR) / DAY / 14) + offset;
  const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  const start = PAY_CYCLE_ANCHOR + idx * 14 * DAY;
  return { start: iso(start), end: iso(start + 13 * DAY) };
}

/* -------------------------------------------------------------------- tips */

export type TipMethod = "card" | "cash" | "clover" | "other";
export const TIP_METHODS: TipMethod[] = ["card", "cash", "clover", "other"];

/** Cash tips are already in hand; every other tip is owed by the club. */
export const isPayoutTip = (m: TipMethod) => m !== "cash";

/** How a tip was paid: what staff picked, else how the visit itself was paid. */
export function tipMethodOf(a: { tip_payment_method?: string | null; payment_method?: string | null }): TipMethod {
  const m = (a.tip_payment_method || "").toLowerCase();
  if (TIP_METHODS.includes(m as TipMethod)) return m as TipMethod;
  const pm = (a.payment_method || "").toLowerCase();
  if (pm === "cash") return "cash";
  if (pm.includes("clover")) return "clover";
  if (pm === "card" || pm === "stripe") return "card";
  return "other";
}

/* ------------------------------------------------------------------- hours */

/** Monday (YYYY-MM-DD) of the Detroit week containing this instant. */
export function detroitWeekKey(iso: string): string {
  const d = new Date(new Date(iso).toLocaleString("en-US", { timeZone: "America/Detroit" }));
  const dow = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dow);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

type Shift = { clock_in_at: string; clock_out_at: string | null; auto_closed?: boolean; admin_adjusted?: boolean; in_period?: boolean };

export function shiftHours(s: Shift): number {
  if (!s.clock_out_at) return 0;
  return Math.max(0, (new Date(s.clock_out_at).getTime() - new Date(s.clock_in_at).getTime()) / 3_600_000);
}

/** Never clocked out, or closed by the system and not yet checked by a person. */
export const shiftNeedsCheck = (s: Shift) => !s.clock_out_at || (!!s.auto_closed && !s.admin_adjusted);

/**
 * Splits hours into regular and overtime. Shifts with in_period = false happened
 * earlier in the first week: they use up the 40 hours but are not paid again.
 */
export function splitOvertime(shifts: Shift[]) {
  const byWeek = new Map<string, number>();
  let regular = 0, overtime = 0;
  for (const s of [...shifts].sort((a, b) => Date.parse(a.clock_in_at) - Date.parse(b.clock_in_at))) {
    const week = detroitWeekKey(s.clock_in_at);
    const before = byWeek.get(week) ?? 0;
    const hours = shiftHours(s);
    byWeek.set(week, before + hours);
    if (s.in_period === false) continue;
    const reg = Math.min(hours, Math.max(0, 40 - before));
    regular += reg;
    overtime += hours - reg;
  }
  return { regular: round2(regular), overtime: round2(overtime) };
}

/* ---------------------------------------------------------------- training */

type PtSession = { id: string; starts_at: string; attendance: "attended" | "unconfirmed" | "no_show"; client?: string };

/** One paid hour per start time, however many clients trained together. */
export function ptHours(sessions: PtSession[]) {
  const paid = new Set(sessions.filter((s) => s.attendance === "attended").map((s) => Date.parse(s.starts_at)));
  // Once one client is known to have come, the hour is paid whatever the others did.
  const unconfirmed = sessions.filter((s) => s.attendance === "unconfirmed" && !paid.has(Date.parse(s.starts_at)));
  return { paid: paid.size, unconfirmed, noShows: sessions.filter((s) => s.attendance === "no_show").length };
}

/* ------------------------------------------------------------------- build */

/** Each class once; a paid record wins so it can never be paid a second time. */
function uniqueClasses(rows: any[]) {
  const seen = new Map<string, any>();
  for (const c of rows) {
    const key = c.session_id ? `s:${c.session_id}` : `i:${c.id}`;
    const prev = seen.get(key);
    if (!prev || (c.already_paid && !prev.already_paid)) seen.set(key, c);
  }
  return [...seen.values()];
}

export function therapistPay(serviceMinutes: number, turnoverMinutes: number, serviceRate: number, turnoverRate: number) {
  return round2(round2((serviceMinutes / 60) * serviceRate) + round2((turnoverMinutes / 60) * turnoverRate));
}

export function buildPayroll(sources: PayrollSource[], settings: PaySettings[]): PayrollLine[] {
  const set = new Map(settings.map((s) => [s.person_key, s]));
  const groups = new Map<string, PayrollSource[]>();
  for (const s of sources) {
    const g = groups.get(s.person_key);
    if (g) g.push(s);
    else groups.set(s.person_key, [s]);
  }
  const sum = (rows: any[], f: (r: any) => number) => rows.reduce((a, r) => a + f(r), 0);
  const lines: PayrollLine[] = [];
  for (const [key, rows] of groups) {
    const of = (source: string) => rows.filter((r) => r.source === source).map((r) => r.detail);
    const cfg = set.get(key);
    const shifts = of("shift");
    const worked = shifts.filter((s) => s.in_period !== false);
    const spa = of("spa");
    const pt = ptHours(of("pt"));
    const cls = uniqueClasses(of("class"));
    if (!worked.length && rows.every((r) => r.source === "shift")) continue;

    const { regular, overtime } = splitOvertime(shifts);
    const hourlyRate = positiveRate(shifts.find((s) => s.hourly_rate != null)?.hourly_rate);
    const hourlyPay = round2(regular * (hourlyRate ?? 0) + overtime * (hourlyRate ?? 0) * 1.5);

    const serviceRate = positiveRate(cfg?.spa_service_rate);
    const turnoverRate = positiveRate(cfg?.spa_turnover_rate);
    const spaServiceMinutes = sum(spa, (s) => Number(s.minutes || 0));
    const spaTurnoverMinutes = sum(spa, (s) => Number(s.turnover_minutes || 0));
    const spaPay = therapistPay(spaServiceMinutes, spaTurnoverMinutes, serviceRate ?? 0, turnoverRate ?? 0);
    const tips = (owed: boolean) =>
      round2(sum(spa.filter((s) => isPayoutTip(tipMethodOf({ tip_payment_method: s.tip_method, payment_method: s.payment_method })) === owed), (s) => Number(s.tip || 0)));

    const ptRate = positiveRate(cfg?.per_pt_session);
    const ptPay = round2(pt.paid * (ptRate ?? 0));

    const due = cls.filter((c) => !c.already_paid);
    const classPay = round2(sum(due, (c) => Number(c.amount || 0)));

    const missingRate =
      (worked.length > 0 && hourlyRate == null) ||
      (spaServiceMinutes > 0 && serviceRate == null) ||
      (spaTurnoverMinutes > 0 && turnoverRate == null) ||
      (pt.paid > 0 && ptRate == null) ||
      due.some((c) => c.is_paid_class && positiveRate(c.amount) == null);
    const openShifts = shifts.filter(shiftNeedsCheck).length;

    lines.push({
      person_key: key,
      name: rows[0].person_name,
      departments: [...new Set<string>(worked.map((s) => s.department))],
      regularHours: regular,
      overtimeHours: overtime,
      hourlyRate,
      openShifts,
      spaServices: spa.length,
      spaServiceMinutes,
      spaTurnoverMinutes,
      spaPay,
      tipsOwed: tips(true),
      cashTips: tips(false),
      ptSessions: pt.paid,
      ptUnconfirmed: pt.unconfirmed.length,
      ptNoShows: pt.noShows,
      ptPay,
      classes: due.filter((c) => Number(c.amount || 0) > 0).length,
      classPay,
      classAlreadyPaid: round2(sum(cls.filter((c) => c.already_paid), (c) => Number(c.amount || 0))),
      // Tips are reported separately (Gusto "paycheck tips"), not inside gross wages.
      grossPay: round2(hourlyPay + spaPay + ptPay + classPay),
      gustoEmployeeId: cfg?.gusto_employee_id ?? null,
      missingRate,
      needsAttention: missingRate || openShifts > 0 || pt.unconfirmed.length > 0,
    });
  }
  return lines.sort((a, b) => a.name.localeCompare(b.name));
}

export function payrollCsv(lines: PayrollLine[]): string {
  const cols: [string, (l: PayrollLine) => unknown][] = [
    ["Name", (l) => l.name],
    ["Gusto employee ID", (l) => l.gustoEmployeeId],
    ["Regular hours", (l) => l.regularHours],
    ["Overtime hours", (l) => l.overtimeHours],
    ["Hourly rate", (l) => l.hourlyRate],
    ["Massage minutes", (l) => l.spaServiceMinutes],
    ["Turnover minutes", (l) => l.spaTurnoverMinutes],
    ["Spa pay", (l) => l.spaPay],
    ["Tips owed", (l) => l.tipsOwed],
    ["Cash tips already received (do not pay)", (l) => l.cashTips],
    ["PT sessions", (l) => l.ptSessions],
    ["PT pay", (l) => l.ptPay],
    ["Class pay", (l) => l.classPay],
    ["Gross pay", (l) => l.grossPay],
  ];
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return [cols.map(([h]) => h), ...lines.map((l) => cols.map(([, f]) => f(l)))].map((r) => r.map(esc).join(",")).join("\n");
}
