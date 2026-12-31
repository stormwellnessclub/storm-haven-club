import { expect, it } from "vitest";
import { datesIncludeWeekday, weekdayOfDate } from "./ptHoursDates";

it("reads the weekday from the date itself", () => {
  expect(weekdayOfDate("2027-01-01")).toBe(5); // Friday
  expect(weekdayOfDate("2026-12-31")).toBe(4); // Thursday
  expect(weekdayOfDate("")).toBeNull();
});
it("refuses Friday hours dated only on Thursday December 31", () => {
  expect(datesIncludeWeekday("2026-12-31", "2026-12-31", 5)).toBe(false);
  expect(datesIncludeWeekday("2027-01-01", "2027-01-01", 5)).toBe(true);
});
it("allows ranges that reach the weekday, and open-ended hours", () => {
  expect(datesIncludeWeekday("2026-12-31", "2027-01-01", 5)).toBe(true);
  expect(datesIncludeWeekday("2026-12-28", "2026-12-30", 5)).toBe(false);
  expect(datesIncludeWeekday("2026-12-26", "2026-12-28", 0)).toBe(true); // Sat–Mon wraps over Sunday
  expect(datesIncludeWeekday("2026-12-01", "2026-12-31", 2)).toBe(true);
  expect(datesIncludeWeekday("", "", 3)).toBe(true);
  expect(datesIncludeWeekday("2026-12-31", "", 5)).toBe(true);
});
