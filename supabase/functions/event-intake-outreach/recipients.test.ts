import { describe, expect, it } from "vitest";
import { type FormRow, groupRecipients } from "./recipients";

const form = (o: Partial<FormRow>): FormRow => ({
  id: "f", token: "t", submitted: false, linkSentAt: null, reminderSentAt: null, log: [], isGift: false,
  email: "a@example.com", ownEmail: false, phone: "", userId: null, createdAt: "2026-12-10T00:00:00Z", ...o,
});
const now = new Date("2026-12-17T12:00:00Z").getTime();

describe("who gets the guest form message", () => {
  it("sends one message to a person who reserved two places, using her own seat's link", () => {
    const groups = groupRecipients([form({ id: "guest", isGift: true }), form({ id: "own" })], "unsent", now);
    expect(groups).toHaveLength(1);
    expect(groups[0].primary.id).toBe("own");
    expect(groups[0].forms.map((f) => f.id).sort()).toEqual(["guest", "own"]);
  });
  it("never sends the first message twice", () => {
    expect(groupRecipients([form({ linkSentAt: "2026-12-16T00:00:00Z" })], "unsent", now)).toHaveLength(0);
  });
  it("reminds only guests who were sent the form and have not responded", () => {
    const sent = "2026-12-16T00:00:00Z";
    expect(groupRecipients([form({ linkSentAt: sent })], "reminder", now)).toHaveLength(1);
    expect(groupRecipients([form({ linkSentAt: sent, submitted: true })], "reminder", now)).toHaveLength(0);
    expect(groupRecipients([form({})], "reminder", now)).toHaveLength(0);
  });
  it("does not remind the same guest again within 20 hours", () => {
    const sent = "2026-12-16T00:00:00Z";
    expect(groupRecipients([form({ linkSentAt: sent, reminderSentAt: "2026-12-17T00:00:00Z" })], "reminder", now)).toHaveLength(0);
    expect(groupRecipients([form({ linkSentAt: sent, reminderSentAt: "2026-12-16T15:00:00Z" })], "reminder", now)).toHaveLength(1);
  });
  it("resends to one chosen guest only", () => {
    const groups = groupRecipients([form({ id: "a" }), form({ id: "b", email: "b@example.com" })], "one", now, "b");
    expect(groups.map((g) => g.primary.id)).toEqual(["b"]);
  });
});
