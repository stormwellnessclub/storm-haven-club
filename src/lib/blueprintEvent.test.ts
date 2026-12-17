// @ts-nocheck -- isolated Bun rule tests; no live reservations or payments.
import { test, expect } from "bun:test";
import { BLUEPRINT_EVENT, blueprintFeatured, pickFeaturedEvent, eventReservationsClosed } from "./blueprintEvent";
test("Blueprint stays featured until December 18 at 7:30 PM Michigan time", () => {
  expect(blueprintFeatured(BLUEPRINT_EVENT, Date.parse("2026-12-19T00:29:59Z"))).toBe(true);
  expect(blueprintFeatured(BLUEPRINT_EVENT, Date.parse("2026-12-19T00:30:00Z"))).toBe(false);
});
test("later Society event cannot displace an ongoing Blueprint, but takes over when it ends", () => {
  const society = { ...BLUEPRINT_EVENT, slug: "higher-self-society-2027-02-11", starts_at: "2027-02-12T00:00:00Z" };
  expect(pickFeaturedEvent([society, BLUEPRINT_EVENT], Date.parse("2026-12-18T23:00:00Z"))).toBe(BLUEPRINT_EVENT);
  expect(pickFeaturedEvent([BLUEPRINT_EVENT, society], Date.parse("2026-12-19T00:30:00Z"))).toBe(society);
});
test("closed Blueprint is never promoted", () => {
  expect(blueprintFeatured({ ...BLUEPRINT_EVENT, status: "closed" }, Date.parse("2026-12-15T12:00:00Z"))).toBe(false);
});

test("Blueprint reservations close at midnight while the event remains visible", () => {
  const cutoff = "2026-12-18T05:00:00Z";
  expect(eventReservationsClosed(cutoff, Date.parse("2026-12-18T04:59:59Z"))).toBe(false);
  expect(eventReservationsClosed(cutoff, Date.parse(cutoff))).toBe(true);
  expect(eventReservationsClosed(cutoff, Date.parse("2026-12-18T05:00:01Z"))).toBe(true);
  expect(eventReservationsClosed(null, Date.parse(cutoff))).toBe(false);
  expect(blueprintFeatured(BLUEPRINT_EVENT, Date.parse(cutoff))).toBe(true);
});
