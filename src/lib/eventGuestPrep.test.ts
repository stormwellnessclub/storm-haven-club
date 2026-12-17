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
});
