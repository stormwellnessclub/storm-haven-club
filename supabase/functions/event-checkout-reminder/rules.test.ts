import { describe, expect, it } from "vitest";
import { eventDayLabel, skipReason } from "./rules";

const now = new Date("2026-12-16T12:00:00Z").getTime();
const open = { enabled: true, eventStatus: "on_sale", eventStartsAt: "2026-12-18T22:30:00Z", hasPaidPlace: false, placesLeft: 12 };

describe("unfinished event reservation reminder", () => {
  it("goes out only when switched on", () => {
    expect(skipReason(open, now)).toBeNull();
    expect(skipReason({ ...open, enabled: false }, now)).toBe("reminders_off");
  });
  it("never reminds someone who already has a paid place", () => {
    expect(skipReason({ ...open, hasPaidPlace: true }, now)).toBe("already_reserved");
  });
  it("stops when the event is closed, over or full", () => {
    expect(skipReason({ ...open, eventStatus: "sold_out" }, now)).toBe("event_not_open");
    expect(skipReason({ ...open, eventStartsAt: "2026-12-15T22:30:00Z" }, now)).toBe("event_passed");
    expect(skipReason({ ...open, placesLeft: 0 }, now)).toBe("event_full");
  });
  it("names the day in club time", () => {
    expect(eventDayLabel("2026-12-18T22:30:00Z")).toBe("Friday, December 18");
  });
});
