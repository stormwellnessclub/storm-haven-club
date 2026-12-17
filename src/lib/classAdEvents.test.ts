// @ts-nocheck -- Bun test runner types are not part of browser compilation.
import { afterEach, describe, expect, it, mock } from "bun:test";

// The Meta pixel only loads after the cookie choice allows it, so the tests
// capture what would be handed to it rather than the pixel itself.
const meta: unknown[][] = [];
const ads: unknown[][] = [];
mock.module("@/lib/metaPixel", () => ({ trackMetaEvent: (...a: unknown[]) => void meta.push(a) }));
mock.module("@/lib/googleAds", () => ({
  GOOGLE_ADS_SEND_TO: { classBooking: "ads/booking", classPassPurchase: "ads/pass" },
  reportGoogleAdsConversion: async (...a: unknown[]) => void ads.push(a),
}));
mock.module("@/lib/consent", () => ({ canTrack: async () => false }));
mock.module("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: async () => ({}) } } }));

const { trackClassBooked, trackClassPassPurchased, trackSpaBooked } = await import("./classAdEvents");

const spy = () => { const calls: unknown[][] = []; const f = (...a: unknown[]) => { calls.push(a); }; f.calls = calls; return f; };
const g = globalThis as { gtag?: unknown };

describe("class ad events", () => {
  afterEach(() => {
    delete g.gtag;
    meta.length = 0;
    ads.length = 0;
  });

  it("reports a booking to Meta (Schedule, deduped by booking id) and Google", () => {
    const gtag = spy();
    g.gtag = gtag;
    trackClassBooked({ bookingId: "b1", className: "Cycle" });
    expect(meta).toEqual([["Schedule", { content_name: "Cycle", content_category: "Class" }, "class-booking-b1"]]);
    expect(gtag.calls).toEqual([["event", "class_booked", { class_name: "Cycle" }]]);
  });

  it("reports a pass purchase with its value, deduped by payment id", () => {
    const gtag = spy();
    g.gtag = gtag;
    trackClassPassPurchased({ stripe_payment_intent_id: "pi_1", price_paid: "35.00", pass_type: "single", category: "pilates_cycling" });
    expect(meta[0][0]).toBe("Purchase");
    expect(meta[0][1].value).toBe(35);
    expect(meta[0][2]).toBe("pi_1");
    expect(gtag.calls[0][1]).toBe("purchase");
    expect(gtag.calls[0][2].transaction_id).toBe("pi_1");
  });

  it("sends nothing for a free pass and never throws without the tags", () => {
    trackClassPassPurchased({ price_paid: 0 });
    expect(meta.length).toBe(0);
    expect(() => trackClassBooked({ bookingId: "b2" })).not.toThrow();
  });

  it("never sends a spa treatment's name or category to Meta or Google", () => {
    const gtag = spy();
    g.gtag = gtag;
    trackSpaBooked({ id: "a1", serviceName: "Prenatal Massage", category: "Lymphatic", value: 150 });
    const sent = JSON.stringify([meta, gtag.calls]);
    expect(sent).not.toContain("Prenatal");
    expect(sent).not.toContain("Lymphatic");
    expect(meta).toEqual([["Schedule", { content_name: "Spa treatment", content_category: "Spa", value: 150, currency: "USD" }, "spa-booking-a1"]]);
    expect(gtag.calls.map((c) => c[1])).toEqual(["spa_booked", "purchase"]);
    expect(gtag.calls[1][2]).toEqual({ value: 150, currency: "USD", transaction_id: "spa-a1", item_category: "Spa", item_name: "Spa treatment" });
  });
});
