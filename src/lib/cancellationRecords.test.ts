import { describe, expect, it } from "vitest";
import { bucketOf, dollarsToCents, estimateContractBalance, owedCents, type CancellationRecord } from "./cancellationRecords";

const record = (o: Partial<CancellationRecord>): CancellationRecord => ({
  member_id: "m", outcome: "broke_contract", left_on: "2026-06-01", contract_balance_cents: 0,
  refund_cents: 0, refund_method: null, refunded_on: null, note: null, ...o,
});
const base = { startISO: "2026-02-09", leftISO: "2026-06-01", freezes: [], membershipType: "Gold Membership", gender: "female", paidYearUpfront: false, unpaidDuesPeriods: [] as string[] };

describe("what a cancelled member owes", () => {
  it("adds contract months only for a broken contract", () => {
    const row = { settled: false, unpaid_bills_cents: 25000 };
    expect(owedCents({ ...row, record: record({ contract_balance_cents: 200000 }) })).toBe(225000);
    expect(owedCents({ ...row, record: record({ outcome: "per_agreement" }) })).toBe(25000);
    expect(owedCents({ ...row, record: record({ outcome: "released" }) })).toBe(0);
    expect(owedCents({ ...row, record: record({ outcome: "never_started" }) })).toBe(0);
    expect(owedCents({ ...row, settled: true, record: record({ contract_balance_cents: 200000 }) })).toBe(0);
  });
  it("keeps everyone unmarked until staff decide", () => {
    expect(bucketOf({ settled: false, unpaid_bills_cents: 0, record: null })).toBe("unmarked");
    expect(bucketOf({ settled: true, unpaid_bills_cents: 500, record: null })).toBe("unmarked");
    expect(bucketOf({ settled: false, unpaid_bills_cents: 500, record: record({}) })).toBe("owing");
    expect(bucketOf({ settled: false, unpaid_bills_cents: 500, record: record({ outcome: "released" }) })).toBe("closed");
  });
});

describe("months left on the contract", () => {
  it("counts months not yet billed", () => {
    // Billed Feb 9, Mar 9, Apr 9, May 9 → 8 of 12 left at $250.
    expect(estimateContractBalance(base)).toEqual({ endISO: "2027-02-09", months: 8, monthlyCents: 25000, cents: 200000 });
  });
  it("does not count a month twice when Stripe billed it after they left", () => {
    expect(estimateContractBalance({ ...base, unpaidDuesPeriods: ["2026-05-09", "2026-06-09", "2026-07-09"] })?.months).toBe(6);
  });
  it("is zero after the year, for prepaid years, and never above 12 months", () => {
    expect(estimateContractBalance({ ...base, leftISO: "2027-03-01" })?.cents).toBe(0);
    expect(estimateContractBalance({ ...base, paidYearUpfront: true })?.cents).toBe(0);
    expect(estimateContractBalance({ ...base, leftISO: "2026-01-01" })?.months).toBe(12);
  });
  it("adds completed freeze time to the end date", () => {
    const freezes = [{ status: "completed", actual_start_date: "2026-04-09", actual_end_date: "2026-05-09", requested_start_date: "2026-04-09", requested_end_date: "2026-05-09" }];
    expect(estimateContractBalance({ ...base, freezes })).toMatchObject({ endISO: "2027-03-11", months: 9 });
  });
  it("returns nothing for a bad date", () => expect(estimateContractBalance({ ...base, leftISO: "" })).toBeNull());
});

it("reads typed dollar amounts", () => {
  expect(dollarsToCents("$1,250.50")).toBe(125050);
  expect(dollarsToCents("")).toBe(0);
  for (const bad of ["-5", "abc", "1.234", "1e5"]) expect(dollarsToCents(bad)).toBeNull();
});
