// @ts-nocheck -- Bun test runner types are not part of browser compilation.
import { expect, it } from "bun:test";
import { format, parseISO } from "date-fns";
import { classScheduleWindowEnd } from "./classScheduleWindow";

it("shows the schedule through December 31", () => {
  expect(format(classScheduleWindowEnd(parseISO("2026-12-05")), "yyyy-MM-dd")).toBe("2026-12-31");
});

it("does not shorten the rolling schedule window after December", () => {
  expect(format(classScheduleWindowEnd(parseISO("2026-12-15")), "yyyy-MM-dd")).toBe("2027-01-10");
});
