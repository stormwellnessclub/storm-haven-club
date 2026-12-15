import { describe, it, expect, vi } from "vitest";
import { createElement } from "react";
import { act, render, cleanup } from "@testing-library/react";
import { HolidayHoursBanner } from "@/components/portal/HolidayHoursBanner";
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


describe("member holiday notice date changes", () => {
  it("keeps only upcoming holidays and disappears at Jan 2 midnight while open", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-26T16:00:00Z"));
    const view = render(createElement(HolidayHoursBanner));
    expect(view.container.textContent).not.toContain("Christmas");
    expect(view.container.textContent).toContain("New Year's Eve");
    expect(view.container.textContent).toContain("New Year's Day");
    vi.setSystemTime(new Date("2027-01-02T05:00:00Z"));
    act(() => vi.advanceTimersByTime(60_000));
    expect(view.container.textContent).toBe("");
    cleanup();
    vi.useRealTimers();
  });
});
