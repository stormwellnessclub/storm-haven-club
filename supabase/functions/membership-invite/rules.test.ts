import { describe, it, expect } from "vitest";
import { deliveryLabel, reminderDueAt, reminderSkip, sendBlock, shouldArmReminder, type InviteRow } from "./rules";

const row = (over: Partial<InviteRow> = {}): InviteRow => ({
  status: "invited", invite_token: "t", invite_sent_at: "2026-12-20T12:00:00Z", reminder_due_at: null, reminder_sent_at: null, ...over,
});

describe("membership invitation emails", () => {
  it("never emails someone who already applied, and blocks a repeat within a minute", () => {
    const now = new Date("2026-12-20T12:00:30Z");
    expect(sendBlock(row({ status: "applied" }), now)).toMatch(/already applied/);
    expect(sendBlock(row(), now)).toMatch(/just sent/);
    expect(sendBlock(row(), new Date("2026-12-20T12:02:00Z"))).toBeNull();
    expect(sendBlock(row({ status: "new", invite_token: null, invite_sent_at: null }), now)).toBeNull();
  });
  it("sends the reminder once, 5 days later, only while follow-up is on and the invitation is still open", () => {
    expect(reminderDueAt(new Date("2026-12-20T12:00:00Z")).toISOString()).toBe("2026-12-25T12:00:00.000Z");
    expect(reminderSkip(row(), true)).toBeNull();
    expect(reminderSkip(row(), false)).toBe("follow_up_off");
    expect(reminderSkip(row({ status: "applied" }), true)).toBe("not_invited");
    expect(reminderSkip(row({ status: "new", invite_token: null }), true)).toBe("not_invited");
    expect(reminderSkip(row({ status: "declined", invite_token: null }), true)).toBe("not_invited");
    expect(reminderSkip(row({ reminder_sent_at: "2026-12-25T12:00:00Z" }), true)).toBe("already_reminded");
    expect(shouldArmReminder(row())).toBe(true);
    expect(shouldArmReminder(row({ reminder_due_at: "2026-12-25T12:00:00Z" }))).toBe(false);
    expect(shouldArmReminder(row({ reminder_sent_at: "2026-12-25T12:00:00Z" }))).toBe(false);
  });
  it("reads the email's delivery from the provider's last event", () => {
    expect(deliveryLabel("delivered")).toBe("delivered");
    expect(deliveryLabel("opened")).toBe("delivered");
    expect(deliveryLabel("bounced")).toBe("bounced");
    expect(deliveryLabel("sent")).toBe("sent");
    expect(deliveryLabel(undefined)).toBe("sent");
  });
});
