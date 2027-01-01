import { describe, expect, it } from "vitest";
import { areaFromType } from "./revenueClassifier.ts";
import { Reconciler } from "./billingReconciliation.ts";
import { processStripePage } from "./revenueLedgerSync.ts";
import { syncChargeRefund } from "./refundSync.ts";
import { getInvoicePaymentIntentId, getSubscriptionPeriod, isAnnualFeeInvoice, isKidsCareInvoice } from "./stripeInvoice.ts";

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;

/** Minimal in-memory stand-in for the Supabase query builder. */
function fakeDb(tables: Record<string, Row[]>, rpc: (name: string, args: Row) => unknown = () => null) {
  const rpcCalls: Array<[string, Row]> = [];
  return {
    tables,
    rpcCalls,
    rpc: async (name: string, args: Row) => { rpcCalls.push([name, args]); return { data: rpc(name, args), error: null }; },
    from(name: string) {
      const filters: Array<(r: Row) => boolean> = [];
      let op = "select"; let value: Row | Row[] = {}; let range: [number, number] | null = null;
      const run = () => {
        const all = (tables[name] ??= []);
        if (op === "insert") { all.push(...[value].flat()); return { data: value, error: null }; }
        let rows = all.filter((r) => filters.every((f) => f(r)));
        if (op === "update") rows.forEach((r) => Object.assign(r, value));
        if (op === "delete") tables[name] = all.filter((r) => !rows.includes(r));
        if (range) rows = rows.slice(range[0], range[1] + 1);
        return { data: rows, error: null };
      };
      const q: Row = {
        select: () => q, order: () => q,
        insert: (v: Row) => { op = "insert"; value = v; return q; },
        upsert: (v: Row) => { op = "insert"; value = v; return q; },
        update: (v: Row) => { op = "update"; value = v; return q; },
        delete: () => { op = "delete"; return q; },
        eq: (c: string, v: unknown) => { filters.push((r) => r[c] === v); return q; },
        in: (c: string, v: unknown[]) => { filters.push((r) => v.includes(r[c])); return q; },
        not: (c: string) => { filters.push((r) => r[c] != null); return q; },
        range: (a: number, b: number) => { range = [a, b]; return q; },
        limit: () => q,
        then: (ok: (v: unknown) => unknown, bad: (e: unknown) => unknown) => Promise.resolve(run()).then(ok, bad),
      };
      return q;
    },
  };
}
const reconciler = (db: Row, stripe: Row = {}) =>
  // deno-lint-ignore no-explicit-any
  new Reconciler({ supabase: db, stripe: stripe as any, runId: "run", deadline: Date.now() + 60_000 });

const ANNUAL = "price_1SlA2BLyZrsSqLhs8VX17F0C";
const KIDS = "price_1TCEyxLyZrsSqLhsHLRDNixO";
const basil = (price: string) => ({ lines: { data: [{ pricing: { price_details: { price } } }] } });
const legacy = (price: string) => ({ lines: { data: [{ price: { id: price } }] } });

describe("reading Stripe invoices in both API shapes", () => {
  it("recognises initiation fee and Kids Care bills", () => {
    for (const shape of [basil, legacy]) {
      expect(isAnnualFeeInvoice(shape(ANNUAL))).toBe(true);
      expect(isAnnualFeeInvoice(shape(KIDS))).toBe(false);
      expect(isKidsCareInvoice(shape(KIDS))).toBe(true);
    }
  });
  it("prefers the payment that succeeded over an earlier declined one", () => {
    expect(getInvoicePaymentIntentId({ payments: { data: [
      { status: "open", payment: { payment_intent: "pi_declined" } },
      { status: "paid", payment: { payment_intent: { id: "pi_paid" } } },
    ] } })).toBe("pi_paid");
    expect(getInvoicePaymentIntentId({ payment_intent: "pi_old" })).toBe("pi_old");
    expect(getInvoicePaymentIntentId({})).toBeNull();
  });
  it("reads the billing period from the subscription or its items", () => {
    expect(getSubscriptionPeriod({ items: { data: [{ current_period_start: 1, current_period_end: 2 }] } })).toEqual({ start: 1, end: 2 });
    expect(getSubscriptionPeriod({ current_period_end: 9 }).end).toBe(9);
  });
});

describe("refund sync", () => {
  it("follows Stripe's running total and is safe to repeat", async () => {
    const db = fakeDb({
      manual_charges: [{ id: "c", stripe_payment_intent_id: "pi", status: "succeeded", metadata: { type: "pos" } }],
      payment_attempts: [{ id: "a", stripe_charge_id: "ch", status: "succeeded", metadata: {} }],
    });
    const charge = { id: "ch", amount: 10000, amount_refunded: 4000, payment_intent: "pi" };
    expect(await syncChargeRefund(db, charge, "2026-12-01T00:00:00Z")).toEqual({ charges: 1, payments: 1 });
    expect(db.tables.manual_charges[0]).toMatchObject({ status: "partially_refunded", metadata: { type: "pos", refunded_cents: 4000 } });
    expect(await syncChargeRefund(db, charge)).toEqual({ charges: 0, payments: 0 });
    await syncChargeRefund(db, { ...charge, amount_refunded: 10000 });
    expect(db.tables.manual_charges[0].status).toBe("refunded");
    expect(db.tables.payment_attempts[0]).toMatchObject({ status: "succeeded", metadata: { refunded_cents: 10000, refunded_at: "2026-12-01T00:00:00Z" } });
  });
});

describe("nightly reconciliation", () => {
  it("lists members who owe dues but show active, without changing them", async () => {
    const db = fakeDb({
      billing_arrears: [
        { id: "1", member_id: "owes", amount_due_cents: 25000, amount_paid_cents: 0, status: "unpaid", billing_type: "membership_dues" },
        { id: "2", member_id: "frozen", amount_due_cents: 25000, amount_paid_cents: 0, status: "unpaid", billing_type: "membership_dues" },
      ],
      members: [
        { id: "owes", status: "active", payment_past_due: true },
        { id: "frozen", status: "frozen", payment_past_due: true },
      ],
    });
    expect(await reconciler(db).findOwingButActive()).toBe(true);
    expect(db.tables.billing_reconciliation_items).toHaveLength(1);
    expect(db.tables.billing_reconciliation_items[0]).toMatchObject({ kind: "owes_but_active", action: "needs_review", member_id: "owes" });
    expect(db.rpcCalls).toHaveLength(0);
  });
  it("marks past due only while dues are still owed", async () => {
    const row = { id: "1", member_id: "m", status: "unpaid", billing_type: "membership_dues" };
    const db = fakeDb({ billing_arrears: [row] }, () => "changed");
    expect(await reconciler(db).markPastDue("m", "staff")).toBe("changed");
    row.status = "paid";
    await expect(reconciler(db).markPastDue("m", "staff")).rejects.toThrow("no longer owes");
    expect(db.rpcCalls).toHaveLength(1);
  });
  it("relabels initiation fees that were recorded as dues and leaves real dues alone", async () => {
    const db = fakeDb({
      members: [{ id: "m", annual_fee_subscription_id: "sub_fee", stripe_subscription_id: "sub_dues", annual_fee_paid_at: null }],
      billing_arrears: [
        { id: "fee", member_id: "m", stripe_subscription_id: "sub_fee", billing_type: "membership_dues", status: "paid", paid_at: "2026-11-01T00:00:00Z", amount_paid_cents: 30000 },
        { id: "dues", member_id: "m", stripe_subscription_id: "sub_dues", billing_type: "membership_dues", status: "paid", paid_at: "2026-11-05T00:00:00Z", amount_paid_cents: 25000 },
      ],
    });
    await reconciler(db).relabelAnnualFees();
    expect(db.tables.billing_arrears.map((r) => r.billing_type)).toEqual(["annual_fee", "membership_dues"]);
    expect(db.tables.members[0].annual_fee_paid_at).toBe("2026-11-01T00:00:00Z");
  });
  it("records refunds made in Stripe once", async () => {
    const db = fakeDb({ manual_charges: [{ id: "c", stripe_payment_intent_id: "pi", status: "succeeded", metadata: {} }] });
    const charge = { id: "ch", amount: 5000, amount_refunded: 5000, payment_intent: "pi" };
    const stripe = { refunds: { list: async () => ({ has_more: false, data: [{ id: "re", created: 1_790_000_000, charge }] }) } };
    await reconciler(db, stripe).recordRefunds();
    await reconciler(db, stripe).recordRefunds();
    expect(db.tables.billing_reconciliation_items).toHaveLength(1);
  });
});

describe("revenue areas for the newer checkouts", () => {
  it("maps their charge types", () => {
    expect(areaFromType("seasonal_class_pack")).toBe("classes");
    expect(areaFromType("spa_guest_checkout")).toBe("spa");
    expect(areaFromType("kids_care_pass")).toBe("kids_care");
  });
  it("keeps card fees and gift-card tips out of revenue", async () => {
    const db = fakeDb({ class_passes: [{ stripe_payment_intent_id: "pi_pass", price_paid: 160, pass_type: "Pack" }] });
    const fee = Math.ceil((16000 + 30) / 0.971) - 16000;
    const txn = (id: string, amount: number, metadata: Row) => ({
      id, amount, fee: 0, created: 1_790_000_000, reporting_category: "charge",
      source: { id: `ch_${id}`, payment_intent: `pi_${id}`, description: "Purchase", metadata },
    });
    // deno-lint-ignore no-explicit-any
    await processStripePage(db, {} as any, [
      txn("pass", 16000 + fee, { type: "seasonal_class_pack" }),
      txn("gift", 12000, { purpose: "gift_card", tip_cents: "2000" }),
    ], new Map());
    const [pass, gift] = db.tables.revenue_ledger;
    expect(pass).toMatchObject({ area: "classes", gross_cents: 16000 + fee, fee_cents: fee });
    expect(gift).toMatchObject({ gross_cents: 12000, tip_cents: 2000 });
  });
});
