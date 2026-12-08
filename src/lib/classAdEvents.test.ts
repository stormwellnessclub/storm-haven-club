// @ts-nocheck -- Bun test runner types are not part of browser compilation.
import { afterEach, describe, expect, it } from "bun:test";
const spy = () => { const calls: unknown[][] = []; const f = (...a: unknown[]) => { calls.push(a); }; f.calls = calls; return f; };
import { trackClassBooked, trackClassPassPurchased } from "./classAdEvents";

const g = globalThis as { fbq?: unknown; gtag?: unknown };

describe("class ad events", () => {
  afterEach(() => {
    delete g.fbq;
    delete g.gtag;
  });

  it("reports a booking to Meta (Schedule, deduped by booking id) and Google", () => {
    const fbq = spy();
    const gtag = spy();
    g.fbq = fbq;
    g.gtag = gtag;
    trackClassBooked({ bookingId: "b1", className: "Cycle" });
    expect(fbq.calls).toEqual([["track", "Schedule", { content_name: "Cycle", content_category: "Class" }, { eventID: "class-booking-b1" }]]);
    expect(gtag.calls).toEqual([["event", "class_booked", { class_name: "Cycle" }]]);
  });

  it("reports a pass purchase with its value, deduped by payment id", () => {
    const fbq = spy();
    const gtag = spy();
    g.fbq = fbq;
    g.gtag = gtag;
    trackClassPassPurchased({ stripe_payment_intent_id: "pi_1", price_paid: "35.00", pass_type: "single", category: "pilates_cycling" });
    expect(fbq.calls[0][1]).toBe("Purchase");
    expect(fbq.calls[0][2].value).toBe(35);
    expect(fbq.calls[0][3]).toEqual({ eventID: "pi_1" });
    expect(gtag.calls[0][1]).toBe("purchase");
    expect(gtag.calls[0][2].transaction_id).toBe("pi_1");
  });

  it("sends nothing for a free pass and never throws without the tags", () => {
    const fbq = spy();
    g.fbq = fbq;
    trackClassPassPurchased({ price_paid: 0 });
    expect(fbq.calls.length).toBe(0);
    delete g.fbq;
    expect(() => trackClassBooked({ bookingId: "b2" })).not.toThrow();
  });
});
