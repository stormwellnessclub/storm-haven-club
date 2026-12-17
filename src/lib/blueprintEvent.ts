import type { EventDetailRecord } from "@/components/events/EventDetailView";
import { blueprintImagery } from "./blueprintImagery";

/** Verified public snapshot for build-time HTML; live reads refresh it before booking. */
export const BLUEPRINT_EVENT: EventDetailRecord = {
  id: "231e6465-7831-4541-acab-c802134ba56a", slug: "the-2027-blueprint",
  title: "The 2027 Blueprint", subtitle: "Design your year.",
  starts_at: "2026-12-18T22:30:00Z", duration_minutes: 120,
  signup_closes_at: "2026-12-18T05:00:00Z",
  venue: "Storm Wellness Club", status: "on_sale", members_only: false,
  eligibility: "public", is_included: false, is_ritual: false,
  member_price_cents: 7000, non_member_price_cents: 9500, image_url: blueprintImagery.visionBoard.url,
};
export function eventEndTime(event: EventDetailRecord): number {
  return new Date(event.starts_at).getTime() + (event.duration_minutes ?? 120) * 60_000;
}
export function blueprintFeatured(event: EventDetailRecord, now = Date.now()): boolean {
  return event.slug === BLUEPRINT_EVENT.slug && ["published", "on_sale"].includes(event.status ?? "") && now < eventEndTime(event);
}
export function pickFeaturedEvent(events: EventDetailRecord[], now = Date.now()): EventDetailRecord | null {
  return events.find(e => blueprintFeatured(e, now)) ?? events.find(e => new Date(e.starts_at).getTime() > now) ?? null;
}

export { eventReservationsClosed } from "../../supabase/functions/_shared/eventReservationDeadline";
