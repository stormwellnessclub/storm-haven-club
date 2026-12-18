import { describe, expect, it } from "vitest";
import { holdMissing, holdReminderLabel, holdWhen, lastHoldReminder } from "./spaHolds";

describe("spa holds at risk", () => {
  it("lists only what the client still has to do", () => {
    expect(holdMissing({ has_account: true, needs_waiver: false, needs_card: false, needs_intake: true })).toEqual(["Intake"]);
    expect(holdMissing({ has_account: false, needs_waiver: true, needs_card: true, needs_intake: true })).toEqual(["Account", "Waiver", "Intake", "Card on file"]);
    expect(holdMissing({ has_account: true, needs_waiver: false, needs_card: false, needs_intake: false })).toEqual([]);
  });
  it("ignores owner alerts and reminders that never went out", () => {
    const row = { setup_nudges: [
      { at: "2026-12-17T20:00:00Z", kind: "manual", email: true, sms: true },
      { at: "2026-12-17T21:00:00Z", kind: "24h", email: false, sms: false },
      { at: "2026-12-17T22:00:00Z", kind: "owner_alert", email: true, sms: true },
    ] };
    expect(lastHoldReminder(row)?.kind).toBe("manual");
    expect(lastHoldReminder({ setup_nudges: [] })).toBeNull();
    expect(holdReminderLabel(null)).toBe("No set-up reminder sent from this list yet");
  });
  it("shows the appointment time as booked", () => {
    expect(holdWhen("2026-12-18", "16:30:00")).toBe("Fri Dec 18, 4:30 PM");
  });
});
