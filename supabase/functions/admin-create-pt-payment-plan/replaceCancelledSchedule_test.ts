import { assertEquals, assertThrows } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { assertInstallmentsMatch, replacementCollection, replacementTerms, selectReplacementCard } from "./replaceCancelledSchedule.ts";
const input = { action: "replace_cancelled_schedule", passId: "4d29ab59-c656-4fd9-8c03-f20ae5fb6da0", startDate: "2027-01-06", installmentCents: 61429, feeCents: 1866, count: 4, remainingCents: 245716 };
Deno.test("Nadeen: four approved payments start January 6 and stop before May billing", () => {
  const terms = replacementTerms(input, "2026-12-19");
  assertEquals(terms.start, 1799251200);
  assertEquals(terms.end, 1809619200);
  assertEquals(terms.installmentCents + terms.feeCents, 63295);
});
Deno.test("replacement cannot collect today", () => { assertThrows(() => replacementTerms({ ...input, startDate: "2026-12-19" }, "2026-12-19")); });
Deno.test("replacement cannot collect retroactively", () => { assertThrows(() => replacementTerms({ ...input, startDate: "2026-12-18" }, "2026-12-19")); });
Deno.test("replacement must equal the approved remaining balance", () => { assertThrows(() => replacementTerms({ ...input, remainingCents: 245717 }, "2026-12-19")); });
Deno.test("Susu approved dates finish after April 11 with no May payment", () => {
  const terms = replacementTerms({ ...input, startDate: "2027-01-11" }, "2026-12-19");
  assertEquals(terms.start, 1799683200);
  assertEquals(terms.end, 1810051200);
});
Deno.test("missing or detached card never permits a replacement autopay", () => {
  assertEquals(selectReplacementCard([], "customer", "old", null), null);
  assertEquals(selectReplacementCard([{ id: "old", created: 1, customer: null }], "customer", "old", null), null);
});
Deno.test("saved card choice uses selected, default, then newest owned card", () => {
  const cards = [{ id: "selected", created: 1, customer: "customer" }, { id: "default", created: 2, customer: "customer" }, { id: "newest", created: 3, customer: "customer" }];
  assertEquals(selectReplacementCard(cards, "customer", "selected", "default")?.id, "selected");
  assertEquals(selectReplacementCard(cards, "customer", "detached", "default")?.id, "default");
  assertEquals(selectReplacementCard(cards, "customer", "detached", null)?.id, "newest");
});Deno.test("restart needs the club's unpaid installments to match dates, count and balance", () => {
  const terms = replacementTerms(input, "2026-12-19");
  const rows = ["2027-01-06", "2027-02-06", "2027-03-06", "2027-04-06"].map((due_date) => ({ due_date, amount_cents: 61429 }));
  assertInstallmentsMatch(rows, terms);
  assertThrows(() => assertInstallmentsMatch(rows.slice(1), terms));
  assertThrows(() => assertInstallmentsMatch([{ ...rows[0], due_date: "2027-01-07" }, ...rows.slice(1)], terms));
  assertThrows(() => assertInstallmentsMatch([{ ...rows[0], amount_cents: 1 }, ...rows.slice(1)], terms));
});

Deno.test("restart without a card is refused unless the owner approved it, and never pins a card", () => {
  assertThrows(() => replacementCollection(null, false));
  assertEquals(replacementCollection(null, true), { collection_method: "charge_automatically" });
  assertEquals(replacementCollection("pm_1", false), { default_payment_method: "pm_1", collection_method: "charge_automatically" });
});
Deno.test("Nadeen's no-card restart keeps the same four dates and amounts and still cannot collect today", () => {
  const terms = replacementTerms({ ...input, allowNoCard: true }, "2026-12-26");
  assertEquals([terms.start, terms.end, terms.count, terms.installmentCents + terms.feeCents], [1799251200, 1809619200, 4, 63295]);
  assertThrows(() => replacementTerms({ ...input, allowNoCard: true, startDate: "2026-12-26" }, "2026-12-26"));
});
