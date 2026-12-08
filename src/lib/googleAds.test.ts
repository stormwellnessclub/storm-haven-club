// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

describe("Google Ads conversions follow the advertising choice", () => {
  beforeEach(() => {
    vi.resetModules();
    localStorage.clear();
    (window as unknown as { gtag: unknown }).gtag = vi.fn();
  });

  it("sends nothing after the visitor rejects advertising", async () => {
    localStorage.setItem("cookie_consent_advertising", JSON.stringify({ choice: "denied", at: Date.now() }));
    const { reportGoogleAdsConversion, GOOGLE_ADS_SEND_TO } = await import("./googleAds");
    await reportGoogleAdsConversion(GOOGLE_ADS_SEND_TO.classBooking);
    const calls = (window as unknown as { gtag: ReturnType<typeof vi.fn> }).gtag.mock.calls;
    expect(calls.some((c) => c[0] === "event" && c[1] === "conversion")).toBe(false);
  });

  it("sends the booking conversion after the visitor accepts advertising", async () => {
    localStorage.setItem("cookie_consent_advertising", JSON.stringify({ choice: "granted", at: Date.now() }));
    const { reportGoogleAdsConversion, GOOGLE_ADS_SEND_TO } = await import("./googleAds");
    await reportGoogleAdsConversion(GOOGLE_ADS_SEND_TO.classBooking, { transaction_id: "class-booking-1" });
    const calls = (window as unknown as { gtag: ReturnType<typeof vi.fn> }).gtag.mock.calls;
    expect(calls).toContainEqual(["event", "conversion", { send_to: GOOGLE_ADS_SEND_TO.classBooking, transaction_id: "class-booking-1" }]);
  });
});
