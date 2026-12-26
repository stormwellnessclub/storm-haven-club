import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { buildSpaBookingEvent } from "./spaEvent.ts";

Deno.test("a spa booking reaches Meta as 'Spa treatment' with its price, never the treatment or its page", () => {
  const e = buildSpaBookingEvent({
    id: "a1",
    service_price: "195.00",
    created_at: "2026-12-17T15:00:00Z",
    // Extra fields on the row must not leak through.
    ...({ service_name: "Prenatal Massage", service_category: "Massage" } as Record<string, string>),
  });
  assertEquals(e.eventName, "Schedule");
  assertEquals(e.eventId, "spa-booking-a1");
  assertEquals(e.custom, { content_name: "Spa treatment", content_category: "Spa", value: 195, currency: "USD" });
  assertEquals(e.url, "https://stormwellnessclub.com/spa");
  assertEquals(JSON.stringify(e).includes("Prenatal"), false);
});

Deno.test("an unpriced spa booking carries no amount", () => {
  const e = buildSpaBookingEvent({ id: "a2", service_price: null, created_at: "2026-12-17T15:00:00Z" });
  assertEquals(e.custom, { content_name: "Spa treatment", content_category: "Spa" });
});
