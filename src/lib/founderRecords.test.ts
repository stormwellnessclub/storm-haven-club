import { describe, expect, it } from "vitest";
import { dayFrom } from "./recordLink";
import type { FigureDay } from "./founderOffice";
import * as r from "./founderRecords";

const row = (o: Partial<r.RecordRow> = {}): r.RecordRow => ({ id: "1", day: "2026-12-28", start: 600, title: "Facial", who: "Clea Client", detail: "60 minutes", state: "confirmed", n: 1, places: null, cents: null, link: null, ...o });
const list = (o: Partial<r.RecordList> = {}): r.RecordList => ({ what: "spa", from: "2026-12-27", to: "2026-12-28", read_at: "", count: 2, n: 2, places: 0, cents: null, rows: [row()], ...o });
const day = (d: string, o: Partial<FigureDay> = {}): FigureDay => ({ day: d, booked: 5, places: 10, spa: 1, cafe: 0, money_cents: 1050, training: 0, visits: 0, ...o });
const health = (o: Partial<r.Health> = {}): r.Health => ({ at: "", parts: [{ key: "spa", last: null, n: 1, state: "ok" }], checks: [{ key: "spa_open", n: 0 }], problems: [], ...o });

describe("records behind a number", () => {
  it("says the total the way the number does", () => {
    expect(r.recordTotal(list())).toBe("2 spa appointments");
    expect(r.recordTotal(list({ what: "classes", count: 2, n: 15, places: 20 }))).toBe("15 of 20 places filled, 75%, in 2 classes");
    expect(r.recordTotal(list({ what: "refunds", count: 1, cents: -2550 }))).toBe("-$25.50 in 1 refund or dispute");
  });
  it("notices when a list and a number differ, and stays quiet when the days are not covered", () => {
    const days = [day("2026-12-27"), day("2026-12-28")];
    expect(r.agrees("spa", list(), days)).toBe(true);
    expect(r.agrees("spa", list({ n: 3 }), days)).toBe(false);
    expect(r.agrees("money", list({ cents: 2100 }), days)).toBe(true);
    expect(r.agrees("classes", list({ n: 10, places: 19 }), days)).toBe(false);
    expect(r.agrees("spa", list({ to: "2026-12-29" }), days)).toBeNull();
  });
  it("finds by any words and keeps the dates on the full page", () => {
    expect(r.findRecords([row(), row({ id: "2", who: "Other" })], "clea fac")).toHaveLength(1);
    expect(r.recordPage("money", "2026-12-22", "2026-12-28")).toContain("from=2026-12-22&to=2026-12-28");
    expect(r.isRecord("spa")).toBe(true); expect(r.isRecord("toString")).toBe(false); expect(r.isRecord(null)).toBe(false);
  });
  it("reads a day from an address and ignores nonsense", () => {
    expect(dayFrom("2026-12-29")?.getDate()).toBe(29);
    for (const x of ["2026-02-31", "today", "", null]) expect(dayFrom(x)).toBeNull();
  });
});
describe("system health", () => {
  it("never calls a check that did not run fine", () => {
    expect(r.healthLine(health())).toBe("Everything is connected and up to date.");
    expect(r.healthLine(health({ checks: [{ key: "spa_open", n: null }] }))).toMatch(/1 thing is worth a look/);
    expect(r.healthLine(health({ parts: [{ key: "spa", last: null, n: null, state: "error" }] }))).toMatch(/1 part isn’t connected/);
  });
  it("lists every department record it can open", () => {
    for (const d of r.DEPARTMENTS_HEALTH) for (const k of d.keys) expect(r.isRecord(k)).toBe(true);
  });
});
