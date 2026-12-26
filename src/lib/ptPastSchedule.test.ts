import { describe, expect, it } from "vitest";
import { detroitDay, exceptionPassed, hoursEnded, splitPast, waitlistPast } from "./ptPastSchedule";

const today = "2026-12-23";
describe("past PT schedule entries", () => {
  it("uses the Michigan calendar day, not UTC", () => {
    expect(detroitDay(new Date("2026-12-24T03:00:00Z"))).toBe("2026-12-23");
  });
  it("moves weekly hours out only after their last day; ongoing hours stay", () => {
    expect(hoursEnded({ effective_end: "2026-12-22" }, today)).toBe(true);
    expect(hoursEnded({ effective_end: "2026-12-23" }, today)).toBe(false);
    expect(hoursEnded({ effective_end: null }, today)).toBe(false);
  });
  it("moves time off out only after its last day", () => {
    expect(exceptionPassed({ date: "2026-12-08", end_date: null }, today)).toBe(true);
    expect(exceptionPassed({ date: "2026-12-20", end_date: "2026-12-25" }, today)).toBe(false);
    expect(exceptionPassed({ date: "2026-12-23", end_date: null }, today)).toBe(false);
  });
  it("moves waitlist requests out once their day has passed; any-date requests stay", () => {
    expect(waitlistPast({ preferred_date: "2026-12-22" }, today)).toBe(true);
    expect(waitlistPast({ preferred_date: "2026-12-23" }, today)).toBe(false);
    expect(waitlistPast({ preferred_date: null }, today)).toBe(false);
  });
  it("keeps every row in exactly one list", () => {
    const rows = [{ preferred_date: "2026-12-01" }, { preferred_date: null }, { preferred_date: "2026-12-30" }];
    const { current, past } = splitPast(rows, (w) => waitlistPast(w, today));
    expect(past).toEqual([rows[0]]);
    expect(current).toEqual([rows[1], rows[2]]);
  });
});
