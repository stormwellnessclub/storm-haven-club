import { membershipCommitment, type CommitmentFreeze } from "@/lib/membershipCommitment";
import { calculateMemberMonthlyRevenue } from "@/lib/membershipPricing";

/** How a cancelled membership ended, as marked by staff. */
export const OUTCOMES = {
  broke_contract: { label: "Broke contract", help: "Left before the year was up without our agreement. They owe unpaid bills and the months left." },
  per_agreement: { label: "Followed the agreement", help: "Finished the year or cancelled the way the agreement allows. They owe only unpaid bills." },
  released: { label: "We released them", help: "We agreed to let them go. They owe nothing." },
  never_started: { label: "Never became a member", help: "Applied or paid but never started. They owe nothing." },
} as const;
export type Outcome = keyof typeof OUTCOMES;

export const REFUND_METHODS = { zelle: "Zelle", stripe: "Stripe", cash: "Cash", check: "Check", other: "Other" } as const;
export type RefundMethod = keyof typeof REFUND_METHODS;

export interface CancellationRecord {
  member_id: string;
  outcome: Outcome;
  left_on: string | null;
  contract_balance_cents: number;
  refund_cents: number;
  refund_method: RefundMethod | null;
  refunded_on: string | null;
  note: string | null;
}

interface Row {
  settled: boolean;
  unpaid_bills_cents: number;
  record: CancellationRecord | null;
}

/** What this person still owes the club. Nobody is counted as owing contract months until staff mark it. */
export function owedCents({ settled, unpaid_bills_cents, record }: Row): number {
  if (settled || record?.outcome === "released" || record?.outcome === "never_started") return 0;
  return unpaid_bills_cents + (record?.outcome === "broke_contract" ? record.contract_balance_cents : 0);
}

export type Bucket = "unmarked" | "owing" | "closed";
export function bucketOf(row: Row): Bucket {
  if (!row.record) return "unmarked";
  return owedCents(row) > 0 ? "owing" : "closed";
}

export interface ContractEstimate {
  endISO: string;
  months: number;
  monthlyCents: number;
  cents: number;
}

/**
 * Suggested balance for the months left on a broken contract. An estimate at
 * today's listed price, for staff to check before saving. Months Stripe kept
 * billing after they left are already in unpaid bills, so they are not counted twice.
 */
export function estimateContractBalance(input: {
  startISO: string;
  leftISO: string;
  freezes: CommitmentFreeze[];
  membershipType: string | null;
  gender: string | null;
  paidYearUpfront: boolean;
  /** period_start of each unpaid dues bill */
  unpaidDuesPeriods: string[];
}): ContractEstimate | null {
  const c = membershipCommitment(input.startISO, input.freezes, input.leftISO);
  if (!c) return null;
  const billedAfterLeaving = input.unpaidDuesPeriods.filter((d) => d.slice(0, 10) >= input.leftISO).length;
  // Left before the first day: the contract is 12 months, never more.
  const months = Math.max(0, Math.min(12, c.monthsRemaining) - billedAfterLeaving);
  const monthlyCents = Math.round(calculateMemberMonthlyRevenue(input.membershipType, input.gender, input.paidYearUpfront) * 100);
  return { endISO: c.adjustedEndISO, months, monthlyCents, cents: months * monthlyCents };
}

/** "1,250.50" → 125050; blank → 0; anything else → null. */
export function dollarsToCents(text: string): number | null {
  const t = text.replace(/[$,\s]/g, "");
  if (!t) return 0;
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(t)) return null;
  return Math.round(Number(t) * 100);
}
