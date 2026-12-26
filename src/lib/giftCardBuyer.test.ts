import { describe, it, expect } from "vitest";
import { giftEmailStatus, recentBoughtGiftCards } from "./giftCardBuyer";

const base = { id: "a", recipient_name: "Farah", recipient_email: "farah@example.com", created_at: "2026-12-25T23:03:00Z" };
const now = new Date("2026-12-26T01:00:00Z").getTime();

describe("the dashboard shows the gift email's real status", () => {
  it("a recorded send shows sent with the Michigan time", () => {
    expect(giftEmailStatus({ ...base, status: "active", email_sent_at: "2026-12-25T23:04:04Z", scheduled_send_at: null }, now))
      .toEqual({ state: "sent", line: "Email sent to farah@example.com", when: "December 25 at 6:04 PM" });
  });
  it("a gift waiting for its date shows scheduled, never sent", () => {
    expect(giftEmailStatus({ ...base, status: "scheduled", email_sent_at: null, scheduled_send_at: "2026-12-31T14:00:00Z" }, now))
      .toEqual({ state: "scheduled", line: "Email scheduled for farah@example.com", when: "December 31 at 9:00 AM" });
  });
  it("no sending record never claims the email was sent", () => {
    expect(giftEmailStatus({ ...base, status: "active", email_sent_at: null, scheduled_send_at: null }, now))
      .toEqual({ state: "pending", line: "Email not sent yet", when: null });
  });
});

describe("the dashboard lists only recent, valid gifts", () => {
  const card = (id: string, created_at: string, status = "active") => ({ ...base, id, created_at, status, email_sent_at: created_at, scheduled_send_at: null });
  it("leaves out cancelled gifts and gifts older than 30 days, newest first, three at most", () => {
    const list = recentBoughtGiftCards([
      card("old", "2026-11-01T00:00:00Z"), card("void", "2026-12-24T00:00:00Z", "void"),
      card("b", "2026-12-20T00:00:00Z"), card("d", "2026-12-25T00:00:00Z"), card("c", "2026-12-22T00:00:00Z"), card("a", "2026-12-10T00:00:00Z"),
    ], now);
    expect(list.map((c) => c.id)).toEqual(["d", "c", "b"]);
  });
});
