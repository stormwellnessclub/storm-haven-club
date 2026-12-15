import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { addDays, format, startOfDay, endOfDay } from "date-fns";
import type { DateRange } from "@/components/admin/DateRangePicker";
import { fetchAllByIds, fetchAllRows } from "@/lib/fetchAllRows";
import { clubTodayDateStr } from "@/lib/clubTime";
import { fetchRevenueSummary, sumRows } from "@/lib/revenueLedger";
import {
  billDollars, cardStatusOn, chargeDollars, chargeMethodLabel, clubRange, duesDates, listPriceDues, paysYearly, summarizeBills,
  type AttemptRow, type CardStatus,
} from "@/lib/paymentTracking";

const DAY_MS = 86_400_000;
const inTier = (membershipType: string | null | undefined, tier?: string) =>
  !tier || (membershipType ?? "").toLowerCase().includes(tier);
const cardLabel = (m: { card_brand: string | null; card_last4: string | null }) =>
  m.card_brand && m.card_last4 ? `${m.card_brand} •••• ${m.card_last4}` : "Card";

/** When each member was sent an email of this type, oldest first. */
async function emailTimes(emailType: string, memberIds: Array<string | null>): Promise<Map<string, number[]>> {
  const rows = await fetchAllByIds<{ member_id: string; created_at: string }>(memberIds, (ids, from, to) =>
    supabase.from("email_audit_log").select("id, member_id, created_at")
      .eq("email_type", emailType).in("member_id", ids).order("created_at").order("id").range(from, to));
  const byMember = new Map<string, number[]>();
  for (const r of rows) byMember.set(r.member_id, [...(byMember.get(r.member_id) ?? []), new Date(r.created_at).getTime()]);
  return byMember;
}

/** An email counts for a payment when it went out with it, not at any time in the past. */
function emailedFor(times: Map<string, number[]>, memberId: string | null, eventAt: string | null, withinDays: number): boolean {
  if (!memberId || !eventAt) return false;
  const start = new Date(eventAt).getTime() - 5 * 60_000;
  return (times.get(memberId) ?? []).some((t) => t >= start && t <= start + withinDays * DAY_MS);
}

export interface FailedPayment {
  id: string;
  member_id: string | null;
  member_name: string;
  member_email: string;
  membership_type: string;
  amount: number;
  currency: string;
  status: string;
  decline_code: string | null;
  decline_reason: string | null;
  failure_message: string | null;
  failure_code: string | null;
  attempt_number: number | null;
  next_retry_at: string | null;
  created_at: string;
  failed_at: string | null;
  invoice_id: string | null;
  invoice_number: string | null;
  email_sent: boolean;
  /** Paid or settled since this attempt. */
  settled: boolean;
}

export interface UpcomingPayment {
  member_id: string;
  member_name: string;
  member_email: string;
  membership_type: string;
  expected_amount: number;
  /** Club date, yyyy-MM-dd. */
  next_billing_date: string;
  pays_yearly: boolean;
  card_status: CardStatus;
  card_brand: string | null;
  card_last4: string | null;
  card_exp_month: number | null;
  card_exp_year: number | null;
  is_founding_member: boolean;
}

export interface UpcomingPayments {
  payments: UpcomingPayment[];
  /** Members left out because no future billing date is saved for them. */
  missingDate: number;
}

export interface SuccessfulPayment {
  id: string;
  source: "manual_charge" | "payment_attempt";
  member_id: string | null;
  member_name: string;
  member_email: string;
  description: string;
  /** Dollars kept, after refunds. */
  amount: number;
  refunded: number;
  payment_method: string;
  date: string;
  receipt_sent: boolean;
  stripe_id: string | null;
}

export interface PaymentEmail {
  id: string;
  recipient_email: string;
  recipient_name: string | null;
  email_type: string;
  subject: string | null;
  status: string;
  sent_at: string | null;
  created_at: string;
  member_id: string | null;
  application_id: string | null;
  template_data: any;
}

export function useFailedPayments(dateRange: DateRange, filters?: {
  declineCode?: string;
  status?: string;
  tier?: string;
  emailSent?: boolean | null;
}) {
  return useQuery({
    queryKey: ["failed-payments", dateRange, filters],
    queryFn: async () => {
      const { from, before } = clubRange(dateRange);
      const data = await fetchAllRows<any>((start, end) => {
        let query = supabase
          .from("payment_attempts")
          .select(`
            id, member_id, amount, currency, status, decline_code, decline_reason, failure_message, failure_code,
            attempt_number, next_retry_at, created_at, failed_at, invoice_id, invoice_number, resolved_at, superseded_at,
            members!inner (first_name, last_name, email, membership_type)
          `)
          .in("status", ["failed", "requires_action", "pending"]);
        if (from) query = query.gte("created_at", from);
        if (before) query = query.lt("created_at", before);
        if (filters?.declineCode) query = query.eq("decline_code", filters.declineCode);
        if (filters?.status) query = query.eq("status", filters.status);
        return query.order("created_at", { ascending: false }).order("id").range(start, end);
      });

      const rows = data.filter((pa) => inTier(pa.members.membership_type, filters?.tier));
      const emails = await emailTimes("payment_failed", rows.map((pa) => pa.member_id));

      const result: FailedPayment[] = rows.map((pa) => ({
        id: pa.id,
        member_id: pa.member_id,
        member_name: `${pa.members.first_name} ${pa.members.last_name}`,
        member_email: pa.members.email,
        membership_type: pa.members.membership_type,
        amount: Number(pa.amount) || 0,
        currency: pa.currency || "usd",
        status: pa.status,
        decline_code: pa.decline_code,
        decline_reason: pa.decline_reason,
        failure_message: pa.failure_message,
        failure_code: pa.failure_code,
        attempt_number: pa.attempt_number,
        next_retry_at: pa.next_retry_at,
        created_at: pa.created_at,
        failed_at: pa.failed_at,
        invoice_id: pa.invoice_id,
        invoice_number: pa.invoice_number,
        email_sent: emailedFor(emails, pa.member_id, pa.created_at, 30),
        settled: !!(pa.resolved_at || pa.superseded_at),
      }));

      if (filters?.emailSent !== null && filters?.emailSent !== undefined) {
        return result.filter(r => r.email_sent === filters.emailSent);
      }

      return result;
    },
  });
}

export function useUpcomingPayments(daysAhead: number = 30, filters?: {
  tier?: string;
  cardStatus?: "expiring" | "expired" | "valid";
  foundingMemberOnly?: boolean;
}) {
  return useQuery({
    queryKey: ["upcoming-payments", daysAhead, filters],
    queryFn: async (): Promise<UpcomingPayments> => {
      const members = await fetchAllRows<any>((start, end) => {
        let query = supabase
          .from("members")
          .select("id, first_name, last_name, email, membership_type, gender, is_founding_member, billing_type, next_billing_date, card_brand, card_last4, card_exp_month, card_exp_year")
          .not("stripe_subscription_id", "is", null)
          .is("records_cancelled_at", null)
          .in("status", ["active", "past_due"]);
        if (filters?.foundingMemberOnly) query = query.eq("is_founding_member", true);
        return query.order("id").range(start, end);
      });

      const today = clubTodayDateStr();
      const until = format(addDays(new Date(`${today}T12:00:00`), daysAhead), "yyyy-MM-dd");
      const payments: UpcomingPayment[] = [];
      let missingDate = 0;

      for (const m of members) {
        if (!inTier(m.membership_type, filters?.tier)) continue;
        if (!m.next_billing_date || m.next_billing_date < today) {
          missingDate++;
          continue;
        }
        for (const day of duesDates(m, today, until)) {
          const status = cardStatusOn(m, today, day);
          if (filters?.cardStatus === "expired" && status !== "expired" && status !== "missing") continue;
          if (filters?.cardStatus === "expiring" && status !== "expiring") continue;
          if (filters?.cardStatus === "valid" && status !== "valid") continue;
          payments.push({
            member_id: m.id,
            member_name: `${m.first_name} ${m.last_name}`,
            member_email: m.email,
            membership_type: m.membership_type,
            expected_amount: listPriceDues(m),
            next_billing_date: day,
            pays_yearly: paysYearly(m),
            card_status: status,
            card_brand: m.card_brand,
            card_last4: m.card_last4,
            card_exp_month: m.card_exp_month,
            card_exp_year: m.card_exp_year,
            is_founding_member: !!m.is_founding_member,
          });
        }
      }

      payments.sort((a, b) => a.next_billing_date.localeCompare(b.next_billing_date));
      return { payments, missingDate };
    },
  });
}

export function useSuccessfulPayments(dateRange: DateRange, filters?: {
  paymentType?: string;
  tier?: string;
  foundingMemberOnly?: boolean;
}) {
  return useQuery({
    queryKey: ["successful-payments", dateRange, filters],
    queryFn: async () => {
      const { from, before } = clubRange(dateRange);
      const memberFields = "members (first_name, last_name, email, membership_type, card_brand, card_last4, is_founding_member)";

      const [charges, bills] = await Promise.all([
        fetchAllRows<any>((start, end) => {
          let query = supabase
            .from("manual_charges")
            .select(`id, member_id, amount, status, metadata, description, created_at, stripe_payment_intent_id, ${memberFields}`)
            .in("status", ["succeeded", "refunded", "partially_refunded"]);
          if (from) query = query.gte("created_at", from);
          if (before) query = query.lt("created_at", before);
          return query.order("created_at", { ascending: false }).order("id").range(start, end);
        }),
        fetchAllRows<any>((start, end) => {
          let query = supabase
            .from("payment_attempts")
            .select(`id, member_id, amount, status, metadata, succeeded_at, invoice_number, stripe_payment_intent_id, ${memberFields}`)
            .eq("status", "succeeded");
          if (from) query = query.gte("succeeded_at", from);
          if (before) query = query.lt("succeeded_at", before);
          return query.order("succeeded_at", { ascending: false }).order("id").range(start, end);
        }),
      ]);

      const keep = (member: any) =>
        !!member && inTier(member.membership_type, filters?.tier) && (!filters?.foundingMemberOnly || member.is_founding_member);
      const listedCharges = filters?.paymentType === "Subscription" ? [] : charges.filter((c) => keep(c.members));
      const listedBills = filters?.paymentType === "Manual Charge" ? [] : bills.filter((b) => keep(b.members));
      const receipts = await emailTimes("charge_confirmation", [...listedCharges, ...listedBills].map((r) => r.member_id));

      const results: SuccessfulPayment[] = [
        ...listedCharges.map((c): SuccessfulPayment => {
          const { net, refunded } = chargeDollars(c);
          return {
            id: c.id,
            source: "manual_charge",
            member_id: c.member_id,
            member_name: `${c.members.first_name} ${c.members.last_name}`,
            member_email: c.members.email,
            description: c.description,
            amount: net,
            refunded,
            payment_method: chargeMethodLabel(c.description, cardLabel(c.members)),
            date: c.created_at,
            receipt_sent: emailedFor(receipts, c.member_id, c.created_at, 1),
            stripe_id: c.stripe_payment_intent_id,
          };
        }),
        ...listedBills.map((b): SuccessfulPayment => {
          const { net, refunded } = billDollars(b);
          return {
            id: b.id,
            source: "payment_attempt",
            member_id: b.member_id,
            member_name: `${b.members.first_name} ${b.members.last_name}`,
            member_email: b.members.email,
            description: b.invoice_number ? `Invoice ${b.invoice_number}` : "Subscription Payment",
            amount: net,
            refunded,
            payment_method: cardLabel(b.members),
            date: b.succeeded_at,
            receipt_sent: emailedFor(receipts, b.member_id, b.succeeded_at, 1),
            stripe_id: b.stripe_payment_intent_id,
          };
        }),
      ];

      return results.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    },
  });
}

export function usePaymentEmails(dateRange: DateRange, filters?: {
  emailType?: string;
  status?: string;
  search?: string;
}) {
  return useQuery({
    queryKey: ["payment-emails", dateRange, filters],
    queryFn: async () => {
      const paymentEmailTypes = [
        "payment_failed",
        "charge_confirmation",
        "admin_payment_failed_alert",
        "annual_fee_payment_request",
        "add_card_for_dues",
      ];

      let query = supabase
        .from("email_audit_log")
        .select("*")
        .in("email_type", paymentEmailTypes)
        .order("created_at", { ascending: false });

      if (dateRange.from) {
        query = query.gte("created_at", startOfDay(dateRange.from).toISOString());
      }
      if (dateRange.to) {
        query = query.lte("created_at", endOfDay(dateRange.to).toISOString());
      }
      if (filters?.emailType) {
        query = query.eq("email_type", filters.emailType);
      }
      if (filters?.status) {
        query = query.eq("status", filters.status);
      }
      if (filters?.search) {
        query = query.or(`recipient_email.ilike.%${filters.search}%,recipient_name.ilike.%${filters.search}%`);
      }

      const { data, error } = await query;
      if (error) throw error;

      return (data || []) as PaymentEmail[];
    },
  });
}

export interface MemberBillingFailure {
  id: string;
  member_id: string;
  first_name: string;
  last_name: string;
  email: string;
  membership_type: string;
  status: string;
  subscription_status: string;
  stripe_subscription_id: string | null;
  stripe_customer_id: string | null;
  card_brand: string | null;
  card_last4: string | null;
  card_exp_month: number | null;
  card_exp_year: number | null;
}

export function useMembersWithBillingFailures() {
  return useQuery({
    queryKey: ["members-billing-failures"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("members")
        .select("id, member_id, first_name, last_name, email, membership_type, status, subscription_status, stripe_subscription_id, stripe_customer_id, card_brand, card_last4, card_exp_month, card_exp_year")
        .in("subscription_status", ["incomplete", "incomplete_expired", "past_due", "unpaid"]);

      if (error) throw error;

      return (data || []) as MemberBillingFailure[];
    },
    refetchInterval: 60000,
  });
}

export function useRetryInvoice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (memberId: string) => {
      const { data, error } = await supabase.functions.invoke("stripe-payment", {
        body: { action: "retry_subscription_invoice", memberId },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["members-billing-failures"] });
      queryClient.invalidateQueries({ queryKey: ["admin-members"] });
    },
  });
}

export function useSyncMemberStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (memberId: string) => {
      const { data, error } = await supabase.functions.invoke("stripe-payment", {
        body: { action: "sync_member_subscription_status", memberId },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["members-billing-failures"] });
      queryClient.invalidateQueries({ queryKey: ["admin-members"] });
    },
  });
}

export function useDeactivateMember() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (memberId: string) => {
      const { data, error } = await supabase.functions.invoke("stripe-payment", {
        body: { action: "deactivate_member", memberId },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["members-billing-failures"] });
      queryClient.invalidateQueries({ queryKey: ["admin-members"] });
    },
  });
}

/** Failed bills in the period, each counted once however many times the card was tried. */
export function useFailedBillStats(dateRange: DateRange) {
  return useQuery({
    queryKey: ["failed-bill-stats", dateRange],
    queryFn: async () => {
      const { from, before } = clubRange(dateRange);
      const attempts = await fetchAllRows<AttemptRow>((start, end) => {
        let query = supabase
          .from("payment_attempts")
          .select("id, amount, status, member_id, created_at, invoice_id, stripe_invoice_id, decline_code, attempt_number, resolved_at, superseded_at, metadata")
          .not("member_id", "is", null)
          .in("status", ["failed", "requires_action", "succeeded"]);
        if (from) query = query.gte("created_at", from);
        if (before) query = query.lt("created_at", before);
        return query.order("created_at").order("id").range(start, end);
      });
      return summarizeBills(attempts);
    },
  });
}

/** Everything the club collected, from the revenue ledger: all sales, after refunds. */
export function useCollectedTotal(dateRange: DateRange) {
  return useQuery({
    queryKey: ["collected-total", dateRange],
    queryFn: async () => {
      const start = dateRange.from ?? new Date(2025, 0, 1);
      const end = dateRange.to ?? new Date(`${clubTodayDateStr()}T12:00:00`);
      return sumRows(await fetchRevenueSummary(start, end)).gross;
    },
  });
}
