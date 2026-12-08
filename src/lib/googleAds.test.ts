// @ts-nocheck -- Bun test runner types are not part of browser compilation.
import { beforeEach, describe, expect, it, mock } from "bun:test";

const store = new Map<string, string>();
const gtag = mock(() => {});
globalThis.localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};
globalThis.window = globalThis;
globalThis.gtag = gtag;
globalThis.addEventListener ??= () => {};
globalThis.location ??= { hostname: "stormwellnessclub.com" };

const { reportGoogleAdsConversion, GOOGLE_ADS_SEND_TO } = await import("./googleAds");
const conversions = () => gtag.mock.calls.filter((c) => c[0] === "event" && c[1] === "conversion");

describe("Google Ads conversions follow the advertising choice", () => {
  beforeEach(() => {
    store.clear();
    gtag.mockClear();
  });

  it("sends nothing after the visitor rejects advertising", async () => {
    store.set("cookie_consent_advertising", JSON.stringify({ choice: "denied", at: Date.now() }));
    await reportGoogleAdsConversion(GOOGLE_ADS_SEND_TO.classBooking);
    expect(conversions()).toHaveLength(0);
  });

  it("sends the booking conversion after the visitor accepts advertising", async () => {
    store.set("cookie_consent_advertising", JSON.stringify({ choice: "granted", at: Date.now() }));
    await reportGoogleAdsConversion(GOOGLE_ADS_SEND_TO.classBooking, { transaction_id: "class-booking-1" });
    expect(conversions()).toEqual([["event", "conversion", { send_to: GOOGLE_ADS_SEND_TO.classBooking, transaction_id: "class-booking-1" }]]);
  });
});
