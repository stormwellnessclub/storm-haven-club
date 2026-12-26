import { describe, expect, it } from "vitest";
import { classHasEnded, unmarkedAttendees } from "./classAttendance";

describe("unmarked attendees", () => {
  it("lists only people not yet checked in or marked no-show", () => {
    const list = [
      { id: 1 }, { id: 2, isCheckedIn: true }, { id: 3, isNoShow: true },
      { id: 4, isCancelled: true }, { id: 5, isAdminHold: true },
    ];
    expect(unmarkedAttendees(list).map((a) => a.id)).toEqual([1]);
  });
});

describe("class has ended (Michigan time)", () => {
  it("is false before the class ends and true after", () => {
    // 6:00–7:00 PM Detroit on Dec 1, 2026 = 23:00–00:00 UTC
    expect(classHasEnded("2026-12-01", "18:00:00", "19:00:00", new Date("2026-12-01T23:30:00Z"))).toBe(false);
    expect(classHasEnded("2026-12-01", "18:00:00", "19:00:00", new Date("2026-12-02T00:00:01Z"))).toBe(true);
  });
  it("falls back to the start time when no end time is saved", () => {
    expect(classHasEnded("2026-12-01", "18:00:00", null, new Date("2026-12-01T23:30:00Z"))).toBe(true);
  });
});
