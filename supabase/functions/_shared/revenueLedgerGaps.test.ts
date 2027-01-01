import { describe, expect, it } from "vitest";
import { computeFinancials } from "../../../src/lib/eventFinancials.ts";
import { eventSplit, legacyEventSplit, splitEventPayment } from "./eventRevenue.ts";
import { processStripePage, syncOffline } from "./revenueLedgerSync.ts";

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;

/** In-memory stand-in for the Supabase query builder; filters behave like the database's. */
function fakeDb(tables: Record<string, Row[]>) {
  const log: string[] = [];
  // deno-lint-ignore no-explicit-any
  const db: any = {
    tables, log, failInsert: false,
    from(name: string) {
      const f: Array<(r: Row) => boolean> = [];
      let op = "select"; let value: Row[] = []; let range: [number, number] | null = null;
      const q: Row = {
        select: () => q, order: () => q, limit: () => q, or: () => q,
        upsert: (v: Row) => { op = "upsert"; value = [v].flat(); return q; },
        delete: () => { op = "delete"; return q; },
        eq: (c: string, v: unknown) => { f.push((r) => r[c] === v); return q; },
        neq: (c: string, v: unknown) => { f.push((r) => r[c] !== v); return q; },
        in: (c: string, v: unknown[]) => { f.push((r) => v.includes(r[c])); return q; },
        is: (c: string, v: unknown) => { f.push((r) => (r[c] ?? null) === v); return q; },
        not: (c: string, o: string, v: string) => {
          const list = o === "in" ? v.replace(/[()]/g, "").split(",") : [];
          f.push((r) => (o === "in" ? !list.includes(r[c]) : r[c] != null)); return q;
        },
        like: (c: string, p: string) => { f.push((r) => String(r[c] ?? "").startsWith(p.replace("%", ""))); return q; },
        gt: (c: string, v: number) => { f.push((r) => r[c] > v); return q; },
        gte: (c: string, v: string) => { f.push((r) => r[c] >= v); return q; },
        lt: (c: string, v: string) => { f.push((r) => r[c] < v); return q; },
        range: (a: number, b: number) => { range = [a, b]; return q; },
        then: (ok: (v: unknown) => unknown, bad: (e: unknown) => unknown) => Promise.resolve().then(() => {
          const all = (tables[name] ??= []);
          if (name === "revenue_ledger") log.push(op);
          if (op === "upsert") {
            if (db.failInsert) return { data: null, error: new Error("write failed") };
            for (const v of value) {
              const i = all.findIndex((r) => r.source === v.source && r.source_ref === v.source_ref && r.line_no === v.line_no);
              if (i >= 0) all[i] = { ...all[i], ...v }; else all.push(v);
            }
            return { data: value, error: null };
          }
          let rows = all.filter((r) => f.every((g) => g(r)));
          if (op === "delete") tables[name] = all.filter((r) => !rows.includes(r));
          if (range) rows = rows.slice(range[0], range[1] + 1);
          return { data: rows, error: null };
        }).then(ok, bad),
      };
      return q;
    },
  };
  return db;
}

const AT = "2026-12-10T17:00:00.000Z";
const FROM = "2026-12-01T05:00:00.000Z";
// deno-lint-ignore no-explicit-any
const stripe = { paymentIntents: { retrieve: async () => ({ metadata: {}, description: null }) } } as any;
const charge = (id: string, amount: number, extra: Row = {}) => ({
  id, amount, fee: 0, created: 1_796_900_000, reporting_category: "charge",
  source: { id: `ch_${id}`, payment_intent: `pi_${id}`, description: null, metadata: {}, ...extra },
});
const ledger = (db: Row): Row[] => db.tables.revenue_ledger ?? [];
const sum = (rows: Row[], key = "gross_cents") => rows.reduce((s, r) => s + r[key], 0);
const offline = async (tables: Record<string, Row[]>) => { const db = fakeDb(tables); await syncOffline(db, FROM); return db; };

describe("sales that used to be missing", () => {
  it("records an initiation fee marked paid by hand, old wording and new", async () => {
    const row = { created_at: AT, status: "succeeded" };
    const db = await offline({ manual_charges: [
      { ...row, id: "old", amount: 30000, description: "Initiation Fee - Manual (cash): paid at desk" },
      { ...row, id: "new", amount: 17500, description: "[CHECK] Initiation Fee" },
    ] });
    expect(ledger(db).map((r) => [r.area, r.tender, r.gross_cents])).toEqual([["fees_initiation", "check", 17500], ["fees_initiation", "cash", 30000]]);
  });
  it("uses the $175 men were asked for on older rows that saved $300", async () => {
    const row = { created_at: AT, status: "succeeded", amount: 30000, description: "Initiation Fee - Manual (cash)" };
    const db = await offline({
      manual_charges: [{ ...row, id: "m", application_id: "him" }, { ...row, id: "w", application_id: "her" }],
      membership_applications: [{ id: "him", gender: "Male" }, { id: "her", gender: "female" }],
    });
    expect(ledger(db).map((r) => r.gross_cents)).toEqual([17500, 30000]);
  });
  it("takes off each part refund given by hand, with its share of the tax", async () => {
    const db = await offline({ manual_charges: [{
      id: "c", created_at: AT, amount: 10600, description: "[CASH] 1x Cafe - Latte", status: "partially_refunded", refunded_at: AT,
      metadata: { tax_cents: 600, refunded_cents: 5300, manual_refunds: [{ cents: 2120, at: AT, method: "other" }, { cents: 3180, at: AT, method: "check" }] },
    }] });
    expect(ledger(db).map((r) => [r.kind, r.gross_cents, r.tax_cents])).toEqual([["sale", 10600, 600], ["refund", -2120, -120], ["refund", -3180, -180]]);
  });
  it("records gift cards sold outside Stripe, never free, unpaid, voided or Stripe-paid ones", async () => {
    const card = { created_at: AT, amount_cents: 20000, tip_cents: 0, status: "active", purchase_source: "front_desk" };
    const db = await offline({ gift_cards: [
      { ...card, id: "cash", payment_method: "cash", tip_cents: 3000 },
      { ...card, id: "venmo", payment_method: "venmo", status: "redeemed" },
      { ...card, id: "comp", payment_method: "comp" },
      { ...card, id: "gift", payment_method: "external", purchase_source: "comp" },
      { ...card, id: "void", payment_method: "cash", status: "void" },
      { ...card, id: "pending", payment_method: "cash", status: "pending" },
      { ...card, id: "file", payment_method: "card_on_file" },
      { ...card, id: "ref", payment_method: "external", payment_reference: "pi_123" },
    ] });
    expect(ledger(db).map((r) => [r.source_ref, r.gross_cents, r.tip_cents])).toEqual([["gift_cards:cash", 23000, 3000], ["gift_cards:venmo", 20000, 0]]);
    expect(ledger(db).every((r) => r.area === "gift_cards")).toBe(true);
  });
  it("records a private event paid by check, and only once after it moves to the new billing", async () => {
    const invoice = { id: "inv", event_id: "ev", paid_at: AT, amount_cents: 106000, payment_method: "check", status: "paid", stripe_payment_intent_id: null };
    const event = { id: "ev", flat_total_cents: 100000, tax_enabled: true, pass_processing_fee: false };
    const before = await offline({ private_event_invoices: [invoice], private_events: [event] });
    expect(ledger(before)).toMatchObject([{ area: "events", tender: "check", gross_cents: 106000, tax_cents: 6000 }]);

    const moved = await offline({
      private_event_invoices: [invoice], private_events: [event],
      event_invoices: [{ id: "new", legacy_invoice_id: "inv" }],
      event_payments: [{ id: "pay", invoice_id: "new", financial_id: "fin", occurred_at: AT, amount_cents: 106000, direction: "payment", method: "check" }],
      event_financials: [{ id: "fin", private_event_id: "ev", pricing_mode: "flat", package_price_cents: 100000, tax_enabled: true, tax_rate: 0.06 }],
    });
    expect(ledger(moved)).toHaveLength(1);
    expect(ledger(moved)[0]).toMatchObject({ source_ref: "event_payments:pay", tax_cents: 6000 });
  });
  it("still records an old event invoice paid after its event was moved", async () => {
    const db = await offline({
      private_event_invoices: [{ id: "inv", event_id: "ev", paid_at: AT, amount_cents: 50000, payment_method: "check", status: "paid" }],
      event_invoices: [{ id: "new", legacy_invoice_id: "inv" }],
    });
    expect(ledger(db)).toMatchObject([{ source_ref: "private_event_invoices:inv", gross_cents: 50000 }]);
  });
  it("leaves test events out", async () => {
    const db = await offline({
      event_payments: [{ id: "pay", financial_id: "fin", occurred_at: AT, amount_cents: 5000, direction: "payment", method: "cash" }],
      event_financials: [{ id: "fin", is_test: true, pricing_mode: "flat", package_price_cents: 5000 }],
    });
    expect(ledger(db)).toEqual([]);
  });
});

describe("spa visits paid in more than one way", () => {
  const visit = { id: "s", appointment_date: "2026-12-10", completed_at: AT, service_name: "Massage", service_price: 150, status: "completed", tip_amount: 0 };
  const withCard = async (appts: Row[], cardCents: number) => {
    const db = fakeDb({ spa_appointments: appts });
    await processStripePage(db, stripe, [charge("s", cardCents, { metadata: { type: "spa_service" } })], new Map());
    await syncOffline(db, FROM);
    return db;
  };
  it("counts only the cash part after a card deposit", async () => {
    const db = await withCard([{ ...visit, amount_paid: 150, payment_method: "cash", payment_intent_id: "pi_s" }], 10000);
    expect(ledger(db).map((r) => [r.tender, r.gross_cents])).toEqual([["card", 10000], ["cash", 5000]]);
  });
  it("also takes off extra card charges noted at checkout", async () => {
    const db = await withCard([{ ...visit, amount_paid: 150, payment_method: "cash", staff_notes: "Extra $100.00 charged at checkout (pi_s) on top of $0.00 prepaid." }], 10000);
    expect(sum(ledger(db))).toBe(15000);
  });
  it("shares one card payment between two guests on the same booking", async () => {
    const pair = { ...visit, amount_paid: 150, payment_method: "cash", payment_intent_id: "pi_s" };
    const db = await withCard([pair, { ...pair, id: "s2" }], 20000);
    expect(sum(ledger(db))).toBe(30000);
  });
  it("records cash extras on a visit covered by a gift card or package", async () => {
    const db = await offline({ spa_appointments: [
      { ...visit, amount_paid: 40, payment_method: "gift_card", covered_checkout: { payment_method: "cash", amount_paid: 40 } },
      { ...visit, id: "pkg", amount_paid: 25, payment_method: "spa_package", payment_intent_id: "pi_series", covered_checkout: { payment_method: "other", amount_paid: 25 } },
      { ...visit, id: "card", amount_paid: 30, payment_method: "gift_card", covered_checkout: { payment_method: "card", amount_paid: 30 } },
      { ...visit, id: "legacy", amount_paid: 195, payment_method: "credit", covered_checkout: null },
    ] });
    expect(ledger(db).map((r) => [r.source_ref, r.tender, r.gross_cents])).toEqual([["spa_appointments:s", "cash", 4000], ["spa_appointments:pkg", "other", 2500]]);
  });
  it("does not take a series purchase off the extras", async () => {
    const db = await withCard([{ ...visit, amount_paid: 25, payment_method: "spa_package", payment_intent_id: "pi_s", covered_checkout: { payment_method: "cash", amount_paid: 25 } }], 90000);
    expect(ledger(db).find((r) => r.source === "offline")?.gross_cents).toBe(2500);
  });
  it("records a visit paid by check", async () => {
    const db = await offline({ spa_appointments: [{ ...visit, amount_paid: 150, payment_method: "check" }] });
    expect(ledger(db)).toMatchObject([{ tender: "check", gross_cents: 15000 }]);
  });
});

describe("sales that used to land in the wrong place", () => {
  it("puts an online private-event payment under events with its tax", async () => {
    const db = fakeDb({
      private_event_invoices: [{ id: "inv", event_id: "ev", stripe_payment_intent_id: "pi_pe" }],
      private_events: [{ id: "ev", flat_total_cents: 200000, tax_enabled: true }],
    });
    await processStripePage(db, stripe, [charge("pe", 106000)], new Map());
    expect(ledger(db)).toMatchObject([{ area: "events", gross_cents: 106000, tax_cents: 6000 }]);
  });
  it("splits taxable and untaxed parts of an event", async () => {
    const db = fakeDb({
      event_payments: [{ id: "p", financial_id: "fin", stripe_payment_intent_id: "pi_e" }],
      event_financials: [{ id: "fin", pricing_mode: "itemized", tax_enabled: true, tax_rate: 0.06 }],
      event_financial_items: [
        { financial_id: "fin", classification: "priced", quantity: 1, unit_price_cents: 50000, taxable: true },
        { financial_id: "fin", classification: "priced", quantity: 1, unit_price_cents: 50000, taxable: false },
      ],
    });
    await processStripePage(db, stripe, [charge("e", 103000)], new Map());
    expect(ledger(db).map((r) => [r.taxable, r.gross_cents, r.tax_cents])).toEqual([[true, 53000, 3000], [false, 50000, 0]]);
  });
  it("puts Gut Reset under the café without inventing tax", async () => {
    const db = fakeDb({});
    await processStripePage(db, stripe, [charge("gr", 26500, { description: "Gut Reset — 3 Day", metadata: { purchase_id: "x", option: "3day" } })], new Map());
    expect(ledger(db)).toMatchObject([{ area: "cafe", gross_cents: 26500, tax_cents: 0, taxable: false }]);
  });
  it("gives the money back when a refund fails", async () => {
    const db = fakeDb({});
    const back = (id: string, amount: number, reporting_category: string) => ({ id, amount, fee: 0, created: 1_796_900_100, reporting_category, source: { id: "re", object: "refund", charge: "ch_r" } });
    await processStripePage(db, stripe, [charge("r", 10000, { metadata: { type: "spa_service" } })], new Map());
    await processStripePage(db, stripe, [back("re", -10000, "refund"), back("rf", 10000, "refund_failure")], new Map());
    expect(sum(ledger(db))).toBe(10000);
    expect(new Set(ledger(db).map((r) => r.area))).toEqual(new Set(["spa"]));
  });
});

describe("rebuilding desk sales", () => {
  const order = { id: "o", created_at: AT, payment_method: "cash", total_amount: 10, order_items: [], status: "completed" };
  it("keeps the old rows when writing the new ones fails", async () => {
    const db = await offline({ cafe_orders: [order] });
    db.failInsert = true;
    await expect(syncOffline(db, FROM)).rejects.toThrow("write failed");
    expect(ledger(db)).toHaveLength(1);
  });
  it("removes a sale that no longer exists, after writing", async () => {
    const db = await offline({ cafe_orders: [order, { ...order, id: "gone" }] });
    db.tables.cafe_orders = [order];
    await new Promise((r) => setTimeout(r, 5));
    db.log.length = 0;
    await syncOffline(db, FROM);
    expect(ledger(db).map((r) => r.source_ref)).toEqual(["cafe_orders:o"]);
    expect(db.log.filter((x: string) => x !== "select")).toEqual(["upsert", "delete"]);
  });
});

describe("event tax", () => {
  it("matches the totals the client was quoted, in every pricing mode", () => {
    const items = [
      { classification: "priced", quantity: 2, unit_price_cents: 12345, taxable: true, selected: true },
      { classification: "optional", quantity: 1, unit_price_cents: 9900, taxable: false, selected: true },
      { classification: "optional", quantity: 1, unit_price_cents: 5000, taxable: true, selected: false },
    ];
    for (const pricing_mode of ["flat", "hourly", "per_person", "minimum_spend", "itemized"]) {
      const s = { pricing_mode, package_price_cents: 250000, hourly_rate_cents: 20000, hours: 3, per_person_cents: 8000, headcount: 12, minimum_spend_cents: 90000, discount_cents: 10000, credit_cents: 0, tax_enabled: true, tax_rate: 0.06, pass_processing_fee: true, service_charge_pct: 18 };
      // deno-lint-ignore no-explicit-any
      const quoted = computeFinancials(s as any, items as any);
      expect(eventSplit(s, items)).toMatchObject({ totalCents: quoted.totalCents, taxCents: quoted.taxCents, feeCents: quoted.processingFeeCents });
    }
  });
  it("adds up across a deposit and a balance", () => {
    const s = legacyEventSplit({ flat_total_cents: 250000, tax_enabled: true }, []);
    const [a, b] = [splitEventPayment(s, 132500), splitEventPayment(s, 132500)];
    expect(a.taxCents + b.taxCents).toBe(15000);
  });
});
