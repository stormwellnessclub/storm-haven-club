import { describe, it, expect } from "vitest";
import { upcomingSpecialHours } from "./specialHours";

describe("upcomingSpecialHours", () => {
  it("shows all four before Christmas Eve", () => {
    expect(upcomingSpecialHours(new Date("2026-12-20T15:00:00Z")).length).toBe(4);
  });
  it("still shows Christmas until it ends in Detroit (11:30 PM Dec 25)", () => {
    expect(upcomingSpecialHours(new Date("2026-12-26T04:30:00Z")).map((d) => d.date)).toEqual(["2026-12-25", "2026-12-31", "2027-01-01"]);
  });
  it("shows only New Year's days on Dec 26", () => {
    expect(upcomingSpecialHours(new Date("2026-12-26T15:00:00Z")).map((d) => d.date)).toEqual(["2026-12-31", "2027-01-01"]);
  });
  it("shows nothing on Jan 2", () => {
    expect(upcomingSpecialHours(new Date("2027-01-02T06:00:00Z"))).toEqual([]);
  });
});
