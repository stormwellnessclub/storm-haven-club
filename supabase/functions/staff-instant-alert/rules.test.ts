import { describe, expect, it } from "vitest";
import { fmtDate, fmtTime, fmtWhen, fmtWho, isSameDay } from "./rules";

// 2026-12-20 02:30 UTC is still Saturday Dec 19, 9:30 PM in Michigan.
const lateEvening = new Date("2026-12-20T02:30:00Z");

describe("instant staff alerts", () => {
  it("treats a request for today in Michigan time as same-day", () => {
    expect(isSameDay(["2026-12-19"], lateEvening)).toBe(true);
    expect(isSameDay(["2026-12-20"], lateEvening)).toBe(false);
  });
  it("counts the alternate date too, and ignores missing dates", () => {
    expect(isSameDay(["2026-12-22", "2026-12-19"], lateEvening)).toBe(true);
    expect(isSameDay([null, undefined], lateEvening)).toBe(false);
  });
  it("words the date and time for the text", () => {
    expect(fmtTime("15:00")).toBe("3:00 PM");
    expect(fmtTime("09:15:00")).toBe("9:15 AM");
    expect(fmtTime("afternoon")).toBe("afternoon");
    expect(fmtDate("2026-12-19", lateEvening)).toBe("today (Sat, Dec 19)");
    expect(fmtWhen("2026-12-20", "12:45:00", lateEvening)).toBe("Sun, Dec 20 at 12:45 PM");
    expect(fmtWho("Jane Doe", "3135551212")).toBe("Jane Doe (3135551212)");
    expect(fmtWho("", null)).toBe("Name not given");
  });
});
