// Google Analytics 4 events (gtag is loaded in index.html). Google Ads can
// import these as conversions, so ads can learn who books.
type Gtag = (...args: unknown[]) => void;

/** Sends one GA4 event. Never throws; keep personal data out of params. */
export function trackGoogleEvent(event: string, params: Record<string, string | number> = {}): void {
  try {
    const gtag = (globalThis as { gtag?: Gtag }).gtag;
    if (typeof gtag !== "function") return;
    gtag("event", event, params);
  } catch {
    // Tracking must never surface to the visitor.
  }
}
