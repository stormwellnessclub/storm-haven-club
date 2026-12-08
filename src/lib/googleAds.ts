// Google Ads conversion reporting for class bookings and class-pass purchases.
// Gated by the cookie banner's advertising choice (src/lib/consent.ts): asked
// only in consent regions; Global Privacy Control always blocks.
import { permitsOrdinaryAds, updateGoogleAdConsent } from "@/lib/ad-consent";
import { onConsentChange } from "@/lib/consent";

type Gtag = (...args: unknown[]) => void;

export const GOOGLE_ADS_ID = "AW-18622192215";
export const GOOGLE_ADS_SEND_TO = {
  classBooking: "AW-18622192215/5IIGCIHo3scdENe04K9F",
  classPassPurchase: "AW-18622192215/dRShCITo3scdENe04K9F",
} as const;

let configured = false;

/** Adds the Google Ads destination to the Google tag already on the page, when allowed. */
export async function loadGoogleAds(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  const allowed = await permitsOrdinaryAds();
  updateGoogleAdConsent(allowed ? "granted" : "denied");
  if (!allowed) return false;
  const gtag = (globalThis as { gtag?: Gtag }).gtag;
  if (typeof gtag !== "function") return false;
  if (!configured) {
    gtag("set", "developer_id.dZjgwMW", true);
    gtag("config", GOOGLE_ADS_ID);
    configured = true;
  }
  return true;
}

/** Loads now and again whenever the visitor changes their cookie choice. */
export function startGoogleAds(): void {
  if (typeof window === "undefined") return;
  void loadGoogleAds();
  onConsentChange(() => void loadGoogleAds());
}

/** Reports one confirmed conversion. Never throws. */
export async function reportGoogleAdsConversion(
  sendTo: string,
  params: { value?: number; currency?: string; transaction_id?: string } = {},
): Promise<void> {
  try {
    if (!(await loadGoogleAds())) return;
    (globalThis as { gtag?: Gtag }).gtag?.("event", "conversion", { send_to: sendTo, ...params });
  } catch {
    // Tracking must never surface to the visitor.
  }
}
