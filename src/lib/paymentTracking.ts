import { addMonths, format } from "date-fns";
import { clubDayStart } from "@/lib/clubTime";
import {
  MEMBERSHIP_PRICING, extractTier, getAnnualPrice, getInitiationFee, getMonthlyPrice, normalizeGender,
} from "@/lib/membershipPricing";

/**
 * Rules shared by the payment pages. Two tables store money differently:
 * manual_charges.amount is in cents, payment_attempts.amount is in dollars.
 * Convert here, never in a page. Club-wide totals come from revenue_ledger.
 */

export const TIER_OPTIONS = Object.keys(MEMBERSHIP_PRICING).map((value) => ({
  value,
  label: value.charAt(0).toUpperCase() + value.slice(1),
}));

const round2 = (n: number) => Math.round(n * 100) / 100;

export interface PaidRow {
  amount: number | string | null;
  status?: string | null;
  metadata?: unknown;
}

function refundedDollars(row: PaidRow, paid: number): number {
  const cents = Number((row.metadata as { refunded_cents?: number } | null)?.refunded_cents) || 0;
  if (cents > 0) return Math.min(paid, cents / 100);
  return row.status === "refunded" ? paid : 0;
}

/** Register charges, stored in cents. */
export function chargeDollars(row: PaidRow) {
  const paid = (Number(row.amount) || 0) / 100;
  const refunded = refundedDollars(row, paid);
  return { paid, refunded, net: round2(paid - refunded) };
}

/** Stripe bills, stored in dollars. */
export function billDollars(row: PaidRow) {
  const paid = Number(row.amount) || 0;
  const refunded = refundedDollars(row, paid);
  return { paid, refunded, net: round2(paid - refunded) };
}

/** "[CASH] 2x Latte" was never a card payment. */
export function chargeMethodLabel(description: string | null, cardLabel: string): string {
  const m = /^\s*\[([A-Z_ -]+)\]/i.exec(description ?? "");
  if (!m) return cardLabel;
  const name = m[1].trim().toLowerCase().replace(/_/g, " ");
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export interface AttemptRow {
  id: string;
  amount: number | string | null;
  status: string;
  member_id: string | null;
  created_at: string | null;
  invoice_id?: string | null;
  stripe_invoice_id?: string | null;
  decline_code?: string | null;
  attempt_number?: number | null;
  resolved_at?: string | null;
  superseded_at?: string | null;
}

const FAILED = ["failed", "requires_action"];
const billKey = (a: AttemptRow) => a.stripe_invoice_id || a.invoice_id || a.id;
const at = (a: AttemptRow) => (a.created_at ? new Date(a.created_at).getTime() : 0);

export interface BillSummary {
  bills: number;
  paidFirstTry: number;
  recovered: number;
  unpaid: number;
  unpaidAmount: number;
  unpaidMembers: number;
  failedTries: number;
  topDecline: string | null;
  declineReasons: Array<{ reason: string; count: number }>;
  collected: number;
}

/**
 * One line per bill, however many times the card was tried. Four tries of one
 * $200 bill are one failed payment of $200, not $800.
 */
export function summarizeBills(attempts: AttemptRow[]): BillSummary {
  const bills = new Map<string, AttemptRow[]>();
  for (const a of attempts) {
    if (a.status !== "succeeded" && !FAILED.includes(a.status)) continue;
    const key = billKey(a);
    const list = bills.get(key);
    if (list) list.push(a);
    else bills.set(key, [a]);
  }

  const declines = new Map<string, number>();
  const members = new Set<string>();
  const out: BillSummary = {
    bills: bills.size, paidFirstTry: 0, recovered: 0, unpaid: 0, unpaidAmount: 0, unpaidMembers: 0,
    failedTries: 0, topDecline: null, declineReasons: [], collected: 0,
  };

  for (const list of bills.values()) {
    list.sort((a, b) => at(a) - at(b));
    const failed = list.filter((a) => FAILED.includes(a.status));
    const paid = list.find((a) => a.status === "succeeded");
    out.failedTries += failed.length;
    for (const a of failed) if (a.decline_code) declines.set(a.decline_code, (declines.get(a.decline_code) ?? 0) + 1);
    if (paid) {
      out.collected += billDollars(paid).net;
      // A try before this period still means it did not go through first time.
      if (failed.length === 0 && (paid.attempt_number ?? 1) <= 1) out.paidFirstTry++;
      else out.recovered++;
    } else if (failed.some((a) => !a.resolved_at && !a.superseded_at)) {
      const last = failed[failed.length - 1];
      out.unpaid++;
      out.unpaidAmount += Number(last.amount) || 0;
      if (last.member_id) members.add(last.member_id);
    } else {
      // Settled another way: a later payment, the register or a staff decision.
      out.recovered++;
    }
  }

  out.unpaidAmount = round2(out.unpaidAmount);
  out.collected = round2(out.collected);
  out.unpaidMembers = members.size;
  out.declineReasons = [...declines].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count);
  out.topDecline = out.declineReasons[0]?.reason ?? null;
  return out;
}

/** A percentage, or null when there is nothing to measure. Never a made-up 0% or 100%. */
export const percent = (part: number, whole: number): number | null => (whole > 0 ? (part / whole) * 100 : null);
export const percentLabel = (value: number | null | undefined) => (value == null ? "—" : `${value.toFixed(1)}%`);

/** Picker days are club days: from club midnight up to midnight after the last day. */
export function clubRange(range: { from?: Date; to?: Date }) {
  return {
    from: range.from ? clubDayStart(format(range.from, "yyyy-MM-dd")) : null,
    before: range.to ? clubDayStart(format(range.to, "yyyy-MM-dd"), 1) : null,
  };
}

export interface BillingMember {
  membership_type: string | null;
  gender: string | null;
  is_founding_member: boolean | null;
  billing_type: string | null;
  next_billing_date: string | null;
}

export const paysYearly = (m: Pick<BillingMember, "billing_type" | "is_founding_member">) =>
  m.billing_type ? m.billing_type === "annual" : !!m.is_founding_member;

/** List price of one dues bill. The real amount, with any discount, is only in Stripe. */
export function listPriceDues(m: BillingMember): number {
  const tier = extractTier(m.membership_type);
  const gender = normalizeGender(m.gender);
  return paysYearly(m) ? getAnnualPrice(tier, gender) : getMonthlyPrice(tier, gender);
}

/**
 * Dues dates from `today` to `until` (both yyyy-MM-dd, inclusive), counted from
 * the saved Stripe date. Nothing is guessed: no saved date, or one already
 * past, gives no dates. Months are added to the first date so a bill on the
 * 31st does not slide to the 28th for good.
 */
export function duesDates(m: BillingMember, today: string, until: string): string[] {
  if (!m.next_billing_date || m.next_billing_date < today) return [];
  const first = new Date(`${m.next_billing_date.slice(0, 10)}T12:00:00`);
  const step = paysYearly(m) ? 12 : 1;
  const out: string[] = [];
  for (let i = 0; i < 240; i++) {
    const day = format(addMonths(first, i * step), "yyyy-MM-dd");
    if (day > until) break;
    out.push(day);
  }
  return out;
}

export type CardStatus = "valid" | "expiring" | "expired" | "missing";

/** Cards work through the last day of the month printed on them. */
export function cardStatusOn(
  card: { card_last4: string | null; card_exp_month: number | null; card_exp_year: number | null },
  today: string,
  billingDay: string,
): CardStatus {
  if (!card.card_last4) return "missing";
  if (!card.card_exp_month || !card.card_exp_year) return "valid";
  const expiry = `${card.card_exp_year}-${String(card.card_exp_month).padStart(2, "0")}`;
  if (expiry < today.slice(0, 7)) return "expired";
  if (expiry < billingDay.slice(0, 7)) return "expiring";
  return "valid";
}

export type BillType = "Monthly Dues" | "Yearly Dues" | "Annual Initiation Fee" | "Other";

/**
 * What a past bill was for. The subscription it belongs to decides; the amount
 * cannot, because $175 is both the men's initiation fee and a men's Platinum month.
 */
export function billType(
  subscriptionId: string | null,
  amount: number,
  m: BillingMember & { stripe_subscription_id: string | null; annual_fee_subscription_id: string | null },
): BillType {
  const dues: BillType = paysYearly(m) ? "Yearly Dues" : "Monthly Dues";
  if (subscriptionId) {
    if (subscriptionId === m.annual_fee_subscription_id) return "Annual Initiation Fee";
    if (subscriptionId === m.stripe_subscription_id) return dues;
  }
  const fee = getInitiationFee(normalizeGender(m.gender));
  if (amount === fee && amount !== listPriceDues(m)) return "Annual Initiation Fee";
  return subscriptionId ? "Other" : dues;
}
