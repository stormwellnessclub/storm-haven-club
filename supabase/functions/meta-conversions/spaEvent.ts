// What Meta is told about a spa booking: that a spa treatment was booked and
// its price. Never the treatment's name, its category, or the address of the
// treatment page, because names such as prenatal or lymphatic can count as
// health information, which Meta forbids.

export const SPA_AD_NAME = "Spa treatment";
export const SPA_EVENT_URL = "https://stormwellnessclub.com/spa";

export function buildSpaBookingEvent(appt: { id: string; service_price?: number | string | null; created_at: string }) {
  const value = Number(appt.service_price);
  const priced = Number.isFinite(value) && value > 0;
  return {
    eventName: "Schedule" as const,
    // Same id as the browser pixel, so Meta counts the booking once.
    eventId: `spa-booking-${appt.id}`,
    eventTime: Math.floor(new Date(appt.created_at).getTime() / 1000),
    url: SPA_EVENT_URL,
    custom: {
      content_name: SPA_AD_NAME,
      content_category: "Spa",
      ...(priced ? { value, currency: "USD" } : {}),
    } as Record<string, unknown>,
  };
}
