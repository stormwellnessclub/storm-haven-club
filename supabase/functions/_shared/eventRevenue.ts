// How much of a private-event payment is sales tax, card fee and taxable sale.
//
// Event invoices store one amount (a deposit or a balance), so each payment takes
// its share of the whole event's tax and fee. The event total is worked out the
// same way as the client's quote (src/lib/eventFinancials.ts and, for events that
// never moved to the newer billing, src/lib/privateEvents.ts).

import { MI_SALES_TAX_RATE } from "./revenueClassifier.ts";

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;

export interface EventSplit {
  /** What the client pays for the whole event. */
  totalCents: number;
  taxCents: number;
  feeCents: number;
  /** Pre-tax price that sales tax applies to, and the rest. */
  taxableCents: number;
  untaxedCents: number;
}

const num = (v: unknown) => Number(v) || 0;
const itemTotal = (i: Row) => Math.round(num(i.quantity) * num(i.unit_price_cents));
const sum = (items: Row[]) => items.reduce((s, i) => s + itemTotal(i), 0);
const cardFee = (cents: number) => (cents > 0 ? Math.ceil((cents + 30) / 0.971) - cents : 0);

/** An event on the newer billing (`event_financials` and its items). */
export function eventSplit(f: Row, items: Row[]): EventSplit {
  const priced = items.filter((i) => i.classification === "priced");
  const extras = items.filter((i) => i.classification === "optional" && i.selected);
  const pricedSum = sum(priced);
  const base = f.pricing_mode === "flat" ? num(f.package_price_cents) + pricedSum
    : f.pricing_mode === "hourly" ? Math.round(num(f.hourly_rate_cents) * num(f.hours)) + pricedSum
    : f.pricing_mode === "per_person" ? Math.round(num(f.per_person_cents) * num(f.headcount)) + pricedSum
    : f.pricing_mode === "minimum_spend" ? Math.max(num(f.minimum_spend_cents), pricedSum)
    : pricedSum;
  const gross = base + sum(extras);
  const discount = Math.min(Math.max(num(f.discount_cents), 0), gross);
  const service = Math.round(((gross - discount) * num(f.service_charge_pct)) / 100);
  const wholeBase = ["flat", "hourly", "per_person"].includes(f.pricing_mode);
  let taxable = 0;
  if (f.tax_enabled) {
    taxable = (wholeBase ? base : sum(priced.filter((i) => i.taxable))) + sum(extras.filter((i) => i.taxable));
    if (gross > 0 && discount > 0) taxable = Math.round(taxable * (1 - discount / gross));
  }
  const taxCents = Math.round(taxable * num(f.tax_rate));
  const beforeFee = gross - discount + service + taxCents;
  const feeCents = f.pass_processing_fee ? cardFee(beforeFee) : 0;
  const credit = Math.min(Math.max(num(f.credit_cents), 0), beforeFee + feeCents);
  return {
    totalCents: Math.max(0, beforeFee + feeCents - credit),
    taxCents,
    feeCents,
    taxableCents: taxable,
    untaxedCents: Math.max(0, gross - discount + service - taxable),
  };
}

/** An event still on the first private-event billing (`private_events` and its line items). */
export function legacyEventSplit(e: Row, items: Row[]): EventSplit {
  const flat = num(e.flat_total_cents);
  return eventSplit({
    pricing_mode: flat > 0 ? "flat" : "itemized",
    package_price_cents: flat,
    tax_enabled: e.tax_enabled,
    tax_rate: MI_SALES_TAX_RATE,
    pass_processing_fee: e.pass_processing_fee,
  }, flat > 0 ? [] : items.map((i) => ({ ...i, classification: "priced" })));
}

/** One payment's share of the event's tax and fee, and the sale lines it pays for. */
export function splitEventPayment(split: EventSplit | undefined, paidCents: number) {
  const line = (amount_cents: number, taxable: boolean) => ({ area: "events" as const, amount_cents, taxable });
  if (!split || split.totalCents <= 0) return { lines: [line(1, false)], taxCents: 0, feeCents: 0, known: false };
  const ratio = Math.min(1, Math.abs(paidCents) / split.totalCents);
  const lines = [line(split.taxableCents, split.taxCents > 0), line(split.untaxedCents, false)].filter((l) => l.amount_cents > 0);
  return {
    lines: lines.length ? lines : [line(1, false)],
    taxCents: Math.round(split.taxCents * ratio),
    feeCents: Math.round(split.feeCents * ratio),
    known: true,
  };
}
