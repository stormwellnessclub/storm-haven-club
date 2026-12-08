import { trackMetaEvent } from "@/lib/metaPixel";
import { trackGoogleEvent } from "@/lib/googleTag";

// Class bookings and class-pass purchases, reported to Meta and Google so ads
// can find people who book classes. Ids are booking / payment ids, never
// names or emails.

export function trackClassBooked(details: { bookingId: string; className?: string | null }): void {
  const name = details.className || "Class";
  trackMetaEvent("Schedule", { content_name: name, content_category: "Class" }, `class-booking-${details.bookingId}`);
  trackGoogleEvent("class_booked", { class_name: name });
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
}
