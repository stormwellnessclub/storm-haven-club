import { trackMetaEvent } from "@/lib/metaPixel";
import { trackGoogleEvent } from "@/lib/googleTag";
import { GOOGLE_ADS_SEND_TO, reportGoogleAdsConversion } from "@/lib/googleAds";
import { canTrack } from "@/lib/consent";
import { supabase } from "@/integrations/supabase/client";

function cookie(name: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  return document.cookie.split("; ").find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1);
}

/** Server copy for Meta (same event id as the pixel), only with advertising consent; never throws. */
export async function sendMetaServerEvent(
  kind: "class_booking" | "class_pass" | "spa_booking" | "spa_guest_booking",
  id: string,
  guestToken?: string,
): Promise<void> {
  try {
    if (!(await canTrack("advertising"))) return;
    await supabase.functions.invoke("meta-conversions", {
      body: { kind, id, ...(guestToken ? { token: guestToken } : {}), fbp: cookie("_fbp"), fbc: cookie("_fbc"), url: window.location.href.split("?")[0] },
    });
  } catch {
    // Reporting must never affect a booking or payment.
  }
}

// Class bookings and class-pass purchases, reported to Meta and Google so ads
// can find people who book classes. Ids are booking / payment ids, never
// names or emails.

export function trackClassBooked(details: { bookingId: string; className?: string | null }): void {
  const name = details.className || "Class";
  trackMetaEvent("Schedule", { content_name: name, content_category: "Class" }, `class-booking-${details.bookingId}`);
  void sendMetaServerEvent("class_booking", details.bookingId);
  trackGoogleEvent("class_booked", { class_name: name });
  void reportGoogleAdsConversion(GOOGLE_ADS_SEND_TO.classBooking, { transaction_id: `class-booking-${details.bookingId}` });
}

export function trackClassPassPurchased(pass: {
  stripe_payment_intent_id?: string | null;
  price_paid?: number | string | null;
  pass_type?: string | null;
  category?: string | null;
}): void {
  const value = Number(pass.price_paid);
  if (!Number.isFinite(value) || value <= 0) return;
  const name = [pass.category, pass.pass_type].filter(Boolean).join(" ") || "Class pass";
  const id = pass.stripe_payment_intent_id ?? undefined;
  trackMetaEvent("Purchase", { value, currency: "USD", content_name: name, content_category: "Class pass" }, id);
  if (id) void sendMetaServerEvent("class_pass", id);
  trackGoogleEvent("purchase", {
    value,
    currency: "USD",
    ...(id ? { transaction_id: id } : {}),
    item_category: "Class pass",
    item_name: name,
  });
  void reportGoogleAdsConversion(GOOGLE_ADS_SEND_TO.classPassPurchase, { value, currency: "USD", ...(id ? { transaction_id: id } : {}) });
}

// Spa and café, same rules: value in dollars, deduped by appointment or
// payment id, no personal data. GA4 "purchase" dedupes on transaction_id.
// A treatment's name or category never goes to Meta or Google: names such as
// prenatal or lymphatic can count as health information, which Meta forbids.

const SPA_AD_NAME = "Spa treatment";

export function trackSpaBooked(appt: {
  id: string;
  serviceName?: string | null;
  category?: string | null;
  value?: number | string | null;
  /** Private checkout token when the booking was made without an account. */
  guestToken?: string;
}): void {
  const value = Number(appt.value);
  const priced = Number.isFinite(value) && value > 0;
  trackMetaEvent(
    "Schedule",
    { content_name: SPA_AD_NAME, content_category: "Spa", ...(priced ? { value, currency: "USD" } : {}) },
    `spa-booking-${appt.id}`,
  );
  // Server copy with the same id, so a blocked browser report is not lost and Meta counts it once.
  void (appt.guestToken ? sendMetaServerEvent("spa_guest_booking", appt.id, appt.guestToken) : sendMetaServerEvent("spa_booking", appt.id));
  trackGoogleEvent("spa_booked", {});
  if (priced) {
    trackGoogleEvent("purchase", { value, currency: "USD", transaction_id: `spa-${appt.id}`, item_category: "Spa", item_name: SPA_AD_NAME });
  }
}

/** A submitted spa appointment request (facials and other request-only treatments): a request, not a booking. */
export function trackSpaRequested(): void {
  trackMetaEvent("Lead", { content_category: "Spa" });
  trackGoogleEvent("spa_request", {});
}

export function trackCafeOrder(order: { paymentIntentId?: string | null; value: number; itemCount: number }): void {
  if (!Number.isFinite(order.value) || order.value <= 0) return;
  const id = order.paymentIntentId ?? undefined;
  trackMetaEvent("Purchase", { value: order.value, currency: "USD", content_category: "Café", num_items: order.itemCount }, id);
  trackGoogleEvent("purchase", {
    value: order.value,
    currency: "USD",
    ...(id ? { transaction_id: id } : {}),
    item_category: "Café",
  });
}
