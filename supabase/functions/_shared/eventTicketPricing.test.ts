import { assertEquals } from "jsr:@std/assert";
import { eventSeatSummary, eventSeatTypes } from "./eventTicketPricing.ts";

const total = (t: ReturnType<typeof eventSeatTypes>) => eventSeatSummary(t, 7000, 9500).totalCents;

Deno.test("member, 1 spot = member price", () => assertEquals(total(eventSeatTypes({ isMember: true, quantity: 1 })), 7000));
Deno.test("member, 3 spots = 70 + 95 + 95", () => assertEquals(total(eventSeatTypes({ isMember: true, quantity: 3 })), 26000));
Deno.test("non-member, 2 spots = 95 each", () => assertEquals(total(eventSeatTypes({ isMember: false, quantity: 2 })), 19000));
Deno.test("member buying only for someone else pays non-member price", () =>
  assertEquals(total(eventSeatTypes({ isMember: true, quantity: 1, buyerEmail: "me@x.com", attendeeEmails: ["mom@x.com"] })), 9500));
Deno.test("member listing self among attendees gets one member seat", () =>
  assertEquals(total(eventSeatTypes({ isMember: true, quantity: 2, buyerEmail: "me@x.com", attendeeEmails: ["mom@x.com", "ME@x.com"] })), 16500));
