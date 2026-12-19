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
let adsAllowed = false;
const server: unknown[] = [];
mock.module("@/lib/consent", () => ({ canTrack: async () => adsAllowed }));
mock.module("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke: async (_name: string, opts: { body: unknown }) => { server.push(opts.body); return {}; } } },
}));

const { trackClassBooked, trackClassPassPurchased, trackSpaBooked, trackSpaRequested } = await import("./classAdEvents");
const settle = () => new Promise((r) => setTimeout(r, 0));

const spy = () => { const calls: unknown[][] = []; const f = (...a: unknown[]) => { calls.push(a); }; f.calls = calls; return f; };
const g = globalThis as { gtag?: unknown; document?: unknown; window?: unknown };

describe("class ad events", () => {
  afterEach(() => {
    delete g.gtag;
    meta.length = 0;
    ads.length = 0;
    server.length = 0;
    adsAllowed = false;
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

  it("sends the server copy of a spa booking only when advertising is allowed, with the guest's token for guests", async () => {
    g.document = { cookie: "" };
    g.window = { location: { href: "https://stormwellnessclub.com/spa/massage/prenatal-massage?x=1" } };
    trackSpaBooked({ id: "a1", serviceName: "Prenatal Massage", value: 150 });
    await settle();
    expect(server).toEqual([]);

    adsAllowed = true;
    trackSpaBooked({ id: "a1", serviceName: "Prenatal Massage", value: 150 });
    trackSpaBooked({ id: "a2", value: 150, guestToken: "t".repeat(64) });
    await settle();
    expect(server.map((b) => [b.kind, b.id, b.token])).toEqual([
      ["spa_booking", "a1", undefined],
      ["spa_guest_booking", "a2", "t".repeat(64)],
    ]);
    delete g.document;
    delete g.window;
  });

  it("reports a spa appointment request as a request, without the treatment", () => {
    const gtag = spy();
    g.gtag = gtag;
    trackSpaRequested();
    expect(meta).toEqual([["Lead", { content_category: "Spa" }]]);
    expect(gtag.calls).toEqual([["event", "spa_request", {}]]);
  });
});
