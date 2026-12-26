import { describe, it, expect } from "vitest";
import { buyerActionBlock, BUYER_SENDS_PER_DAY } from "./rules";

const buyer = "11111111-1111-1111-1111-111111111111";
const sent = { purchaser_user_id: buyer, status: "active", email_sent_at: "2026-12-25T23:04:04Z" };

describe("only the person who bought a gift card can download or send it", () => {
  it("the buyer can download, re-send and email themselves a copy", () => {
    for (const a of ["download", "send_recipient", "send_me"] as const) expect(buyerActionBlock(sent, buyer, a)).toBeNull();
  });
  it("another account is refused for every action", () => {
    for (const a of ["download", "send_recipient", "send_me"] as const)
      expect(buyerActionBlock(sent, "22222222-2222-2222-2222-222222222222", a)).toMatch(/isn't linked/);
  });
  it("a card with no linked buyer account is refused, even for a signed-in person", () => {
    expect(buyerActionBlock({ ...sent, purchaser_user_id: null }, buyer, "send_me")).toMatch(/isn't linked/);
    expect(buyerActionBlock(sent, null, "download")).toMatch(/isn't linked/);
  });
});

describe("cancelled, refunded or held gift cards cannot be downloaded or sent", () => {
  it.each(["void", "cancelled", "refunded", "pending"])("status %s is blocked", (status) => {
    for (const a of ["download", "send_recipient", "send_me"] as const)
      expect(buyerActionBlock({ ...sent, status }, buyer, a)).toMatch(/no longer available/);
  });
  it("a card whose payment was refunded or disputed is blocked", () => {
    expect(buyerActionBlock({ ...sent, payment_hold_reason: "refunded" }, buyer, "download")).toMatch(/no longer available/);
  });
  it("a redeemed card can still be viewed and downloaded", () => {
    expect(buyerActionBlock({ ...sent, status: "redeemed" }, buyer, "download")).toBeNull();
  });
});

describe("a scheduled gift keeps its date", () => {
  const scheduled = { purchaser_user_id: buyer, status: "scheduled", scheduled_send_at: "2026-12-31T14:00:00Z", email_sent_at: null };
  const now = new Date("2026-12-26T00:00:00Z").getTime();
  it("cannot be emailed to the recipient early", () => {
    expect(buyerActionBlock(scheduled, buyer, "send_recipient", 0, now)).toMatch(/scheduled/);
  });
  it("can be downloaded or emailed to the buyer right away", () => {
    expect(buyerActionBlock(scheduled, buyer, "download", 0, now)).toBeNull();
    expect(buyerActionBlock(scheduled, buyer, "send_me", 0, now)).toBeNull();
  });
});

describe("re-sends are capped per card per day", () => {
  it(`allows up to ${BUYER_SENDS_PER_DAY} and refuses the next`, () => {
    expect(buyerActionBlock(sent, buyer, "send_recipient", BUYER_SENDS_PER_DAY - 1)).toBeNull();
    expect(buyerActionBlock(sent, buyer, "send_recipient", BUYER_SENDS_PER_DAY)).toMatch(/try again tomorrow/);
    expect(buyerActionBlock(sent, buyer, "send_me", BUYER_SENDS_PER_DAY)).toMatch(/try again tomorrow/);
  });
  it("downloading is never capped", () => {
    expect(buyerActionBlock(sent, buyer, "download", 99)).toBeNull();
  });
});
