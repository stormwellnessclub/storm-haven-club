import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { hasFullNotice, refundCents, refundFeeCents } from "./math.ts";

Deno.test("refund keeps 2.9% + $0.30 processing fee", () => {
  assertEquals(refundFeeCents(17091), 526);
  assertEquals(refundCents(17091), 16565);
});

Deno.test("nothing charged means nothing refunded", () => {
  assertEquals(refundCents(0), 0);
  assertEquals(refundFeeCents(0), 0);
});

Deno.test("24 hours notice boundary", () => {
  const start = Date.UTC(2026, 11, 5, 15);
  assertEquals(hasFullNotice(start, start - 24 * 3600 * 1000), true);
  assertEquals(hasFullNotice(start, start - 23 * 3600 * 1000), false);
});
