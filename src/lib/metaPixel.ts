// Meta Pixel events for ad optimization. The pixel loads only once the cookie
// banner's advertising choice allows it (src/lib/consent.ts); it then counts
// PageView and in-app route changes on its own, so pages never send PageView.
import { canTrack, onConsentChange } from "@/lib/consent";

export type MetaStandardEvent = "Lead" | "Purchase" | "Schedule";

type Fbq = ((...args: unknown[]) => void) & { callMethod?: unknown; queue?: unknown[]; loaded?: boolean; version?: string; push?: unknown };

const PIXEL_ID = "1655394859325871";
let loaded = false;

async function loadMetaPixel(): Promise<void> {
  if (loaded || typeof window === "undefined") return;
  if (!(await canTrack("advertising")) || loaded) return;
  loaded = true;
  const w = window as unknown as { fbq?: Fbq; _fbq?: Fbq };
  if (!w.fbq) {
    const n = function (...args: unknown[]) {
      // eslint-disable-next-line prefer-spread
      if (n.callMethod) (n.callMethod as (...a: unknown[]) => void).apply(n, args);
      else n.queue!.push(args);
    } as Fbq;
    n.push = n;
    n.loaded = true;
    n.version = "2.0";
    n.queue = [];
    w.fbq = n;
    if (!w._fbq) w._fbq = n;
    const s = document.createElement("script");
    s.async = true;
    s.src = "https://connect.facebook.net/en_US/fbevents.js";
    document.head.appendChild(s);
  }
  w.fbq!("init", PIXEL_ID);
  w.fbq!("track", "PageView");
}

/** Loads now and again after the visitor grants advertising. */
export function startMetaPixel(): void {
  if (typeof window === "undefined") return;
  void loadMetaPixel();
  onConsentChange(() => void loadMetaPixel());
}

/**
 * Sends one standard Meta event. Never throws and never blocks: tracking must not break
 * a payment or a form. Keep personal data (names, emails, phones) out of params and eventId.
 */
export function trackMetaEvent(
  event: MetaStandardEvent,
  params: Record<string, string | number> = {},
  eventId?: string,
): void {
  try {
    if (!loaded) return;
    const fbq = (globalThis as { fbq?: Fbq }).fbq;
    if (typeof fbq !== "function") return;
    if (eventId) fbq("track", event, params, { eventID: eventId });
    else fbq("track", event, params);
  } catch {
    // An ad blocker or a pixel error must never surface to the visitor.
  }
}
