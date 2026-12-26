import { describe, expect, it } from "vitest";
import { giftCardDisputeChange, giftCardRefundChange } from "./refundSync.ts";

const card = { amount_cents: 15500, balance_cents: 15500, refunded_cents: 0, payment_hold_reason: null, payment_hold_at: null };
const at = "2026-12-25T12:00:00Z";

describe("gift card whose payment went back", () => {
  it("a fully refunded card is put on hold", () => {
    expect(giftCardRefundChange(card, 16000, 16000, at)).toEqual({ refunded_cents: 16000, payment_hold_reason: "refunded", payment_hold_at: at });
  });
  it("a part refund takes that much value off the card, once", () => {
    expect(giftCardRefundChange(card, 5000, 16000, at)).toEqual({ refunded_cents: 5000, balance_cents: 10500 });
    expect(giftCardRefundChange({ ...card, refunded_cents: 5000, balance_cents: 10500 }, 5000, 16000, at)).toBeNull();
  });
  it("a disputed card is held, stays held if lost, and is released if the club wins", () => {
    expect(giftCardDisputeChange(card, "needs_response", at)).toEqual({ payment_hold_reason: "disputed", payment_hold_at: at });
    const held = { ...card, payment_hold_reason: "disputed", payment_hold_at: at };
    expect(giftCardDisputeChange(held, "under_review", at)).toBeNull();
    expect(giftCardDisputeChange(held, "lost", at)).toEqual({ payment_hold_reason: "dispute_lost", payment_hold_at: at });
    expect(giftCardDisputeChange(held, "won", at)).toEqual({ payment_hold_reason: null, payment_hold_at: null });
  });
  it("winning a dispute never releases a refunded card", () => {
    expect(giftCardDisputeChange({ ...card, payment_hold_reason: "refunded" }, "won", at)).toBeNull();
  });
});
