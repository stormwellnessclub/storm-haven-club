import { describe, expect, it } from "vitest";
import { classifyPayment, decide, fill, type SendFacts } from "./rules";

const wording = { subject: "s", body: "b", button: "c" };
const base: SendFacts = { step: 1, wording, journeyState: "unfinished", payment: "unfinished", completedOnRecord: false, available: true, suppressed: false, firstStepSent: false };

describe("unfinished checkout follow-ups", () => {
  it("sends when she still qualifies", () => expect(decide(base)).toEqual({ action: "send" }));
  it("stops when she has paid or booked", () => {
    expect(decide({ ...base, completedOnRecord: true }).action).toBe("complete");
    expect(decide({ ...base, payment: "completed" }).action).toBe("complete");
  });
  it("sends nothing while the category is off or has no wording", () => {
    expect(decide({ ...base, wording: null })).toEqual({ action: "skip", reason: "category_off" });
    expect(decide({ ...base, wording: { ...wording, body: "  " } })).toEqual({ action: "skip", reason: "category_off" });
  });
  it("treats a declined card and a payment in progress as their own states", () => {
    expect(decide({ ...base, payment: "failed_payment" })).toEqual({ action: "skip", reason: "card_declined", state: "failed_payment" });
    expect(decide({ ...base, payment: "pending_payment" })).toEqual({ action: "skip", reason: "payment_in_progress", state: "pending_payment" });
  });
  it("does not write when the place or time is gone", () =>
    expect(decide({ ...base, available: false, unavailableReason: "event_full" })).toEqual({ action: "skip", reason: "event_full", state: "suppressed" }));
  it("respects unsubscribes and blocks", () =>
    expect(decide({ ...base, suppressed: true })).toEqual({ action: "skip", reason: "unsubscribed_or_blocked", state: "suppressed" }));
  it("never sends a second follow-up without the first, and never a third", () => {
    expect(decide({ ...base, step: 2 })).toEqual({ action: "skip", reason: "first_not_sent" });
    expect(decide({ ...base, step: 2, firstStepSent: true })).toEqual({ action: "send" });
    expect(decide({ ...base, step: 3 as any, firstStepSent: true })).toEqual({ action: "skip", reason: "over_limit" });
  });
  it("reads Stripe payments", () => {
    expect(classifyPayment({ intentStatus: "succeeded" })).toBe("completed");
    expect(classifyPayment({ sessionPaid: true })).toBe("completed");
    expect(classifyPayment({ intentStatus: "processing" })).toBe("pending_payment");
    expect(classifyPayment({ intentStatus: "requires_payment_method", hasPaymentError: true })).toBe("failed_payment");
    expect(classifyPayment({ intentStatus: "requires_payment_method" })).toBe("unfinished");
    expect(classifyPayment(null)).toBe("unfinished");
  });
  it("fills only the known tokens", () =>
    expect(fill("{first_name}, {item} on {date} at {time} {other}", { firstName: "Ana", item: "The 2027 Blueprint", date: "Friday, December 18", time: "5:30 PM" }))
      .toBe("Ana, The 2027 Blueprint on Friday, December 18 at 5:30 PM {other}"));
});
