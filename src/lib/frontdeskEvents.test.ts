// @ts-nocheck -- Bun's test types are outside the application's browser typecheck.
import { expect, test } from "bun:test";
import { FRONT_DESK_EVENT_STATUSES, isEventToday } from "./frontdeskEvents";

test("closed RSVPs do not hide a gathering from front desk", () => {
  expect(FRONT_DESK_EVENT_STATUSES.includes("closed")).toBe(true);
  expect(FRONT_DESK_EVENT_STATUSES.includes("draft")).toBe(false);
  expect(FRONT_DESK_EVENT_STATUSES.includes("cancelled")).toBe(false);
});
test("December 3 at 7 PM belongs to today's Detroit reception despite its December 4 UTC date", () => {
  expect(isEventToday("2026-12-04T00:00:00Z", new Date("2026-12-03T11:29:00Z"))).toBe(true);
  expect(isEventToday("2026-12-04T00:00:00Z", new Date("2026-12-04T05:00:00Z"))).toBe(false);
});