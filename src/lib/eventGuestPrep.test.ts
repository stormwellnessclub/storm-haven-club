import { describe, expect, it } from "vitest";
import { changedAfterPrinting, completionOf, toCsv, type PrepForm } from "./eventGuestPrep";

const form = (o: Partial<PrepForm>): PrepForm => ({ submitted_at: null, guest_updated_at: null, print_status: "not_started", print_status_at: null, answers: {}, files: [], ...o });

describe("guest preparation list", () => {
  it("counts a form as completed only once submitted, and keeps 'nothing needed' apart", () => {
    expect(completionOf(form({}))).toBe("not_yet");
    expect(completionOf(form({ submitted_at: "2026-12-17T01:00:00Z" }))).toBe("completed");
    expect(completionOf(form({ submitted_at: "2026-12-17T01:00:00Z", answers: { no_materials: true } }))).toBe("no_materials");
  });
  it("flags a guest who changed her answers after printing", () => {
    const printed = { print_status: "printed", print_status_at: "2026-12-17T15:00:00Z" };
    expect(changedAfterPrinting(form({ ...printed, guest_updated_at: "2026-12-17T16:00:00Z" }))).toBe(true);
    expect(changedAfterPrinting(form({ ...printed, guest_updated_at: "2026-12-17T14:00:00Z" }))).toBe(false);
    expect(changedAfterPrinting(form({ print_status: "ready", print_status_at: "2026-12-17T15:00:00Z", guest_updated_at: "2026-12-17T16:00:00Z" }))).toBe(true);
    expect(changedAfterPrinting(form({ print_status: "in_preparation", print_status_at: "2026-12-17T15:00:00Z", guest_updated_at: "2026-12-17T16:00:00Z" }))).toBe(false);
  });
  it("keeps commas and quotes intact in the export", () => {
    expect(toCsv([["a,b", 'say "hi"']])).toBe('"a,b","say ""hi"""');
  });
  it("a guest's answer can never run as a spreadsheet formula", () => {
    expect(toCsv([["=HYPERLINK(\"http://x\")", "+1", "@SUM(A1)", "-5", "Gold"]])).toBe('"\'=HYPERLINK(""http://x"")","+1","\'@SUM(A1)","-5","Gold"');
  });
});

import { dashboardEventForms } from "./eventGuestPrep";

describe("guest form on the dashboard", () => {
  const now = new Date("2026-12-17T05:00:00Z");
  const row = (o: Partial<{ access_token: string; submitted_at: string | null; starts_at: string }>) => ({
    access_token: "a", event_title: "The 2027 Blueprint", starts_at: "2026-12-18T22:30:00Z", closes_at: "2026-12-18T01:00:00Z", submitted_at: null, ...o,
  });
  it("shows a reserved guest's form before the event, not completed until submitted", () => {
    expect(dashboardEventForms([row({})], now)).toEqual([{ access_token: "a", event_title: "The 2027 Blueprint", starts_at: "2026-12-18T22:30:00Z", completed: false }]);
    expect(dashboardEventForms([row({ submitted_at: "2026-12-17T01:00:00Z" })], now)[0].completed).toBe(true);
  });
  it("goes away once the event has started", () => {
    expect(dashboardEventForms([row({})], new Date("2026-12-18T22:30:00Z"))).toEqual([]);
  });
  it("shows nothing for a person with no reservation", () => {
    expect(dashboardEventForms([], now)).toEqual([]);
  });
  it("shows one line for two places at the same event, completed only when both are", () => {
    const out = dashboardEventForms([row({ submitted_at: "2026-12-17T01:00:00Z" }), row({ access_token: "b" })], now);
    expect(out).toHaveLength(1);
    expect(out[0].access_token).toBe("a");
    expect(out[0].completed).toBe(false);
  });
});
