import { describe, expect, it } from "vitest";
import { classHasEnded, unmarkedAttendees, occupiedClassSeats } from "./classAttendance";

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


describe("occupied class seats", () => {
  it("counts seven remaining people while retaining the cancelled eighth name", () => {
    const attendees = [...Array.from({ length: 7 }, (_, id) => ({ id, isCancelled: false })), { id: 7, isCancelled: true }];
    expect(occupiedClassSeats(attendees)).toBe(7);
    expect(attendees).toHaveLength(8);
    expect(attendees[7].isCancelled).toBe(true);
  });
  it("frees a seat on cancellation without removing the attendee", () => {
    const attendees = [{ isCancelled: false }, { isCancelled: false }];
    expect(occupiedClassSeats(attendees)).toBe(2);
    attendees[1].isCancelled = true;
    expect(occupiedClassSeats(attendees)).toBe(1);
    expect(attendees).toHaveLength(2);
  });
  it("preserves no-show and held-seat rules", () => {
    expect(occupiedClassSeats([{ isNoShow: true }, { isAdminHold: true }, { isCheckedIn: true }, { isCancelled: true, isAdminHold: true }])).toBe(2);
  });
});
