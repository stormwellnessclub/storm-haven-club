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

import { settlementBlock } from "./math.ts";
Deno.test("late cancel: refund blocked without override", () => {
  if (settlementBlock("refund", false, false, undefined) === null) throw new Error("should block");
});
Deno.test("late cancel: refund blocked with override but no reason", () => {
  if (settlementBlock("refund", false, true, " ") === null) throw new Error("should block");
});
Deno.test("late cancel: refund allowed with override and reason", () => {
  if (settlementBlock("refund", false, true, "Client called Dec 1") !== null) throw new Error("should allow");
});
Deno.test("late cancel: credit allowed without override", () => {
  if (settlementBlock("credit", false, false, undefined) !== null) throw new Error("should allow");
});
Deno.test("24h notice: refund allowed without override", () => {
  if (settlementBlock("refund", true, false, undefined) !== null) throw new Error("should allow");
});
