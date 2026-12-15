// @ts-nocheck
import { describe, it, expect } from "bun:test";
import { buildPayroll, payPeriod, payrollCsv, splitOvertime, tipMethodOf } from "./payroll";

const shift = (inAt: string, hours: number, extra = {}) => ({
  person_key: "user:a", person_name: "Ana", source: "shift",
  detail: { clock_in_at: inAt, clock_out_at: new Date(new Date(inAt).getTime() + hours * 3_600_000).toISOString(), department: "cafe", hourly_rate: 20, ...extra },
});
const pt = (id: string, starts_at: string, attendance: string) => ({ person_key: "instructor:i", person_name: "Kim", source: "pt", detail: { id, starts_at, attendance } });
const cls = (id: string, session_id: string | null, amount: number, already_paid = false, is_paid_class = amount > 0) => ({ person_key: "instructor:i", person_name: "Kim", source: "class", detail: { id, session_id, amount, already_paid, is_paid_class } });
const spa = (minutes: number, turnover_minutes: number, tip = 0, tip_method: string | null = null, payment_method: string | null = null) => ({ person_key: "therapist:t", person_name: "Teresa", source: "spa", detail: { minutes, turnover_minutes, tip, tip_method, payment_method, price: 999 } });
const rates = [{ person_key: "therapist:t", spa_service_rate: 35, spa_turnover_rate: 26 }, { person_key: "instructor:i", per_pt_session: 40 }];

describe("hourly pay", () => {
  it("pays hours over 40 in one week at time and a half", () => {
    const days = ["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-11-06"].map((d) => shift(`${d}T14:00:00Z`, 9));
    const [l] = buildPayroll(days, []);
    expect(l.regularHours).toBe(40);
    expect(l.overtimeHours).toBe(5);
    expect(l.grossPay).toBe(40 * 20 + 5 * 30);
  });
  it("does not combine two weeks into overtime", () => {
    const r = splitOvertime([shift("2026-11-06T14:00:00Z", 30).detail, shift("2026-11-09T14:00:00Z", 30).detail]);
    expect(r).toEqual({ regular: 60, overtime: 0 });
  });
  it("counts hours from before a mid-week start toward 40 without paying them again", () => {
    const rows = [shift("2026-11-02T14:00:00Z", 8, { in_period: false }), ...["03", "04", "05", "06"].map((d) => shift(`2026-11-${d}T14:00:00Z`, 9, { in_period: true }))];
    const [l] = buildPayroll(rows.reverse(), []);
    expect(l.regularHours).toBe(32);
    expect(l.overtimeHours).toBe(4);
    expect(l.grossPay).toBe(32 * 20 + 4 * 30);
  });
  it("leaves out people who only worked before the period", () => {
    expect(buildPayroll([shift("2026-11-02T14:00:00Z", 8, { in_period: false })], [])).toEqual([]);
  });
  it("pays nothing for a shift that was never clocked out and flags it", () => {
    const [l] = buildPayroll([shift("2026-11-02T14:00:00Z", 1, { clock_out_at: null })], []);
    expect(l.grossPay).toBe(0);
    expect(l.openShifts).toBe(1);
    expect(l.needsAttention).toBe(true);
  });
  it("stops flagging a system-closed shift once someone corrected it", () => {
    const flags = (admin_adjusted: boolean) => buildPayroll([shift("2026-11-02T14:00:00Z", 4, { auto_closed: true, admin_adjusted })], [])[0].openShifts;
    expect([flags(false), flags(true)]).toEqual([1, 0]);
  });
  it("treats a zero or blank rate as missing", () => {
    for (const hourly_rate of [0, null]) expect(buildPayroll([shift("2026-11-02T14:00:00Z", 4, { hourly_rate })], [])[0].missingRate).toBe(true);
  });
});

describe("trainers", () => {
  it("pays only hours a client came, and counts the rest separately", () => {
    const [l] = buildPayroll([pt("1", "2026-11-02T14:00:00Z", "attended"), pt("2", "2026-11-02T15:00:00Z", "no_show"), pt("3", "2026-11-02T16:00:00Z", "unconfirmed")], rates);
    expect([l.ptSessions, l.ptNoShows, l.ptUnconfirmed, l.ptPay, l.needsAttention]).toEqual([1, 1, 1, 40, true]);
  });
  it("pays one hour when several clients train together, even if one did not show", () => {
    const [l] = buildPayroll([pt("1", "2026-11-02T14:00:00Z", "attended"), pt("2", "2026-11-02T14:00:00+00:00", "attended"), pt("3", "2026-11-02T14:00:00Z", "no_show"), pt("4", "2026-11-02T14:00:00Z", "unconfirmed")], rates);
    expect([l.ptSessions, l.ptPay, l.ptUnconfirmed]).toEqual([1, 40, 0]);
  });
  it("flags a paid hour with no rate, but not a no-show", () => {
    expect(buildPayroll([pt("1", "2026-11-02T14:00:00Z", "attended")], [])[0].missingRate).toBe(true);
    expect(buildPayroll([pt("1", "2026-11-02T14:00:00Z", "no_show")], [])[0].missingRate).toBe(false);
  });
});

describe("classes", () => {
  it("pays each class once and shows already-paid ones without paying again", () => {
    const [l] = buildPayroll([cls("a", "s1", 30), cls("b", "s1", 30), cls("c", "s2", 30), cls("d", "s2", 30, true), cls("e", "s3", 0), cls("f", null, 15), cls("g", null, 15)], rates);
    expect([l.classPay, l.classAlreadyPaid, l.grossPay, l.missingRate]).toEqual([60, 30, 60, false]);
  });
  it("flags an earned class with no rate", () => {
    expect(buildPayroll([cls("a", "s1", 0, false, true)], rates)[0].missingRate).toBe(true);
  });
});

describe("therapists", () => {
  it("matches Teresa's 9/21-10/4 sheet: minutes, card tips owed, cash tips left out", () => {
    const rows = [spa(90, 20, 49, "card"), spa(90, 20, 60, "cash"), spa(120, 15), spa(120, 15)];
    const [l] = buildPayroll(rows, rates);
    expect([l.spaServiceMinutes, l.spaTurnoverMinutes]).toEqual([420, 70]);
    expect(l.spaPay).toBe(275.33);
    expect(l.grossPay).toBe(275.33);
    expect(l.tipsOwed).toBe(49);
    expect(l.cashTips).toBe(60);
    expect(Math.round((l.grossPay + l.tipsOwed) * 100) / 100).toBe(324.33);
  });
  it("needs both rates", () => {
    expect(buildPayroll([spa(60, 15)], [{ person_key: "therapist:t", spa_service_rate: 35 }])[0].missingRate).toBe(true);
  });
  it("falls back to how the visit was paid when the tip method is blank", () => {
    expect([["cash", null], [null, "cash"], [null, "clover_terminal"], [null, "card"], [null, "credit"]].map(([t, p]) => tipMethodOf({ tip_payment_method: t, payment_method: p })))
      .toEqual(["cash", "cash", "clover", "card", "other"]);
  });
});

it("finds the two-week pay period", () => {
  expect(payPeriod(0, "2026-09-21")).toEqual({ start: "2026-09-21", end: "2026-10-04" });
  expect(payPeriod(0, "2026-11-15")).toEqual({ start: "2026-11-02", end: "2026-11-15" });
  expect(payPeriod(-1, "2026-11-16")).toEqual({ start: "2026-11-02", end: "2026-11-15" });
});

it("keeps cash tips in their own spreadsheet column and never shows visit prices", () => {
  const [head, row] = payrollCsv(buildPayroll([spa(60, 15, 20, "cash"), spa(60, 15, 10, "clover")], rates)).split("\n").map((r) => r.slice(1, -1).split('","'));
  expect(row[head.indexOf("Tips owed")]).toBe("10");
  expect(row[head.indexOf("Cash tips already received (do not pay)")]).toBe("20");
  expect(row.join()).not.toContain("999");
});
