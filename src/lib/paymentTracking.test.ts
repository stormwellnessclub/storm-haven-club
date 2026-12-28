// @ts-nocheck -- Bun test runner types are not part of browser compilation.
import { describe, expect, it } from "bun:test";
import {
  billDollars, billType, cardStatusOn, chargeDollars, chargeMethodLabel, clubRange, duesDates, listPriceDues, percentLabel, percent, summarizeBills,
} from "./paymentTracking";
import { fetchAllRows } from "./fetchAllRows";
import { buildUpcomingCharges, buildProjectedCharges } from "../hooks/useFinancialReporting";

const member = { membership_type: "Gold", gender: "women", is_founding_member: false, billing_type: "monthly", next_billing_date: "2026-12-31" };

describe("payment amounts", () => {
  it("reads register charges as cents and bills as dollars", () => {
    expect(chargeDollars({ amount: 2500 }).net + billDollars({ amount: 200 }).net).toBe(225);
  });
  it("takes off partial and full refunds once", () => {
    expect(chargeDollars({ amount: 2500, status: "partially_refunded", metadata: { refunded_cents: 1000 } }).net).toBe(15);
    expect(chargeDollars({ amount: 2500, status: "refunded", metadata: {} }).net).toBe(0);
    expect(billDollars({ amount: 200, status: "succeeded", metadata: { refunded_cents: 5000 } }).net).toBe(150);
  });
  it("does not call cash a card", () => {
    expect(chargeMethodLabel("[CASH] 2x Latte", "Visa")).toBe("Cash");
    expect(chargeMethodLabel("2x Latte", "Visa")).toBe("Visa");
  });
});

describe("failed bills", () => {
  const a = (id: string, bill: string, status: string, day: number, extra = {}) => ({
    id, stripe_invoice_id: bill, status, amount: 200, member_id: "m1", created_at: `2026-12-0${day}T12:00:00Z`, ...extra,
  });
  it("counts a bill once however many times it was tried", () => {
    const s = summarizeBills([1, 2, 3, 4].map((d) => a(`a${d}`, "in_1", "failed", d, { decline_code: "card_declined" })));
    expect(s).toMatchObject({ bills: 1, unpaid: 1, unpaidAmount: 200, unpaidMembers: 1, failedTries: 4, topDecline: "card_declined" });
  });
  it("separates first-try payments, recovered bills and unpaid ones", () => {
    const s = summarizeBills([
      a("1", "in_1", "succeeded", 1), a("2", "in_2", "failed", 1), a("3", "in_2", "succeeded", 3),
      a("4", "in_3", "failed", 2), a("5", "in_4", "failed", 2, { resolved_at: "2026-12-05" }), a("6", "in_5", "pending", 2),
    ]);
    expect(s).toMatchObject({ bills: 4, paidFirstTry: 1, recovered: 2, unpaid: 1, collected: 400 });
  });
  it("shows a dash, not 0% or 100%, with no data", () => {
    expect(percentLabel(percent(0, 0))).toBe("—");
    expect(percentLabel(percent(1, 4))).toBe("25.0%");
  });
});

describe("upcoming dues", () => {
  it("keeps Aya's Silver founding history while using standard monthly dues after renewal", () => {
    const aya = { ...member, membership_type: 'Silver', is_founding_member: true, billing_type: 'monthly', next_billing_date: '2027-02-09' };
    expect(listPriceDues(aya)).toBe(200);
    expect(duesDates(aya, '2027-02-01', '2027-04-30')).toEqual(['2027-02-09', '2027-03-09', '2027-04-09']);
    expect(listPriceDues({ ...aya, billing_type: 'annual' })).toBe(2400);
    const record = { ...aya, id: 'aya', first_name: 'Aya', last_name: 'Beydoun', email: null, status: 'active', next_annual_fee_date: null, card_brand: null, card_last4: null };
    const range = { start: new Date('2027-02-01T12:00:00'), end: new Date('2027-04-30T12:00:00') };
    expect(buildUpcomingCharges([record], range).map(row => row.amount)).toEqual([200]);
    expect(buildProjectedCharges([record], range).map(row => row.amount)).toEqual([200, 200, 200]);
  });
  it("uses the saved date, keeps the day of the month and never guesses", () => {
    expect(duesDates(member, "2026-12-15", "2027-03-31")).toEqual(["2026-12-31", "2027-01-31", "2027-02-28", "2027-03-31"]);
    expect(duesDates({ ...member, next_billing_date: null }, "2026-12-15", "2027-03-31")).toEqual([]);
    expect(duesDates({ ...member, next_billing_date: "2026-12-01" }, "2026-12-15", "2027-03-31")).toEqual([]);
  });
  it("charges yearly members once, at the yearly price", () => {
    const founding = { ...member, billing_type: "annual", is_founding_member: true };
    expect(duesDates(founding, "2026-12-15", "2027-06-30")).toEqual(["2026-12-31"]);
    expect(listPriceDues(founding)).toBe(3000);
    expect(listPriceDues({ ...founding, billing_type: "monthly" })).toBe(250);
  });
  it("treats a card as good through its last month", () => {
    const card = { card_last4: "4242", card_exp_month: 12, card_exp_year: 2026 };
    expect(cardStatusOn(card, "2026-12-15", "2026-12-31")).toBe("valid");
    expect(cardStatusOn(card, "2026-12-15", "2027-01-05")).toBe("expiring");
    expect(cardStatusOn(card, "2027-01-01", "2027-01-05")).toBe("expired");
    expect(cardStatusOn({ ...card, card_last4: null }, "2026-12-15", "2026-12-31")).toBe("missing");
  });
});

describe("bill type", () => {
  const man = { ...member, gender: "men", membership_type: "Platinum", stripe_subscription_id: "sub_dues", annual_fee_subscription_id: "sub_fee" };
  it("tells a $175 month from a $175 initiation fee", () => {
    expect(billType("sub_dues", 175, man)).toBe("Monthly Dues");
    expect(billType("sub_fee", 175, man)).toBe("Annual Initiation Fee");
    expect(billType("sub_kids", 80, man)).toBe("Other");
    expect(billType("sub_dues", 3000, { ...man, billing_type: "annual" })).toBe("Yearly Dues");
  });
});

describe("ranges and paging", () => {
  it("uses club midnight, including the whole last day", () => {
    const r = clubRange({ from: new Date(2026, 11, 1), to: new Date(2026, 11, 15) });
    expect(r).toEqual({ from: "2026-12-01T05:00:00.000Z", before: "2026-12-16T05:00:00.000Z" });
    expect(clubRange({ to: new Date(2026, 6, 4) }).before).toBe("2026-07-05T04:00:00.000Z");
  });
  it("reads past 1,000 rows and passes errors on", async () => {
    const rows = Array.from({ length: 2300 }, (_, i) => i);
    expect(await fetchAllRows(async (f, t) => ({ data: rows.slice(f, t + 1), error: null }))).toHaveLength(2300);
    await expect(fetchAllRows(async () => ({ data: null, error: new Error("no") }))).rejects.toThrow("no");
  });
});
