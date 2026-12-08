import { trackMetaEvent } from "@/lib/metaPixel";
import { trackGoogleEvent } from "@/lib/googleTag";
import { GOOGLE_ADS_SEND_TO, reportGoogleAdsConversion } from "@/lib/googleAds";

// Class bookings and class-pass purchases, reported to Meta and Google so ads
// can find people who book classes. Ids are booking / payment ids, never
// names or emails.

export function trackClassBooked(details: { bookingId: string; className?: string | null }): void {
  const name = details.className || "Class";
  trackMetaEvent("Schedule", { content_name: name, content_category: "Class" }, `class-booking-${details.bookingId}`);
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

export function trackSpaBooked(appt: { id: string; serviceName?: string | null; category?: string | null; value?: number | string | null }): void {
  const value = Number(appt.value);
  const name = appt.serviceName || "Spa treatment";
  const priced = Number.isFinite(value) && value > 0;
  trackMetaEvent(
    "Schedule",
    { content_name: name, content_category: "Spa", ...(priced ? { value, currency: "USD" } : {}) },
    `spa-booking-${appt.id}`,
  );
  trackGoogleEvent("spa_booked", { service_name: name, ...(appt.category ? { service_category: appt.category } : {}) });
  if (priced) {
    trackGoogleEvent("purchase", { value, currency: "USD", transaction_id: `spa-${appt.id}`, item_category: "Spa", item_name: name });
  }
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
