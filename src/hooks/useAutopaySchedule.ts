import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { addMonths, format } from "date-fns";
import { extractTier, normalizeGender, getInitiationFee } from "@/lib/membershipPricing";
import { fetchAllRows } from "@/lib/fetchAllRows";
import { clubTodayDateStr } from "@/lib/clubTime";
import {
  billDollars, billType, clubRange, duesDates, listPriceDues, paysYearly, percent, summarizeBills, type BillType,
} from "@/lib/paymentTracking";
import type { DateRange } from "@/components/admin/DateRangePicker";

export interface AutopayEntry {
  id: string;
  date: string;
  member_id: string | null;
  member_name: string;
  member_email: string;
  phone: string | null;
  payment_type: BillType;
  tier: string;
  card_info: string | null;
  amount: number;
  status: "success" | "failed" | "pending" | "upcoming";
  decline_reason: string | null;
  is_founding_member: boolean;
}

export interface AutopaySummary {
  totalUpcoming: number;
  totalUpcomingAmount: number;
  totalCollected: number;
  /** Bills, not card tries. */
  totalFailed: number;
  /** Share of bills that were paid, or null when there were none. */
  successRate: number | null;
  /** Members left out because no future billing date is known for them. */
  missingDate: number;
}

function formatCardInfo(
  brand: string | null,
  last4: string | null,
  expMonth: number | null,
  expYear: number | null
): string | null {
  if (!brand && !last4) return null;
  const b = brand ? brand.charAt(0).toUpperCase() + brand.slice(1) : "";
  const l4 = last4 || "????";
  const expStr =
    expMonth && expYear
      ? ` Exp ${String(expMonth).padStart(2, "0")}/${String(expYear % 100).padStart(2, "0")}`
      : "";
  return `${b} xxxx${l4}${expStr}`;
}

export function useAutopaySchedule(
  dateRange: DateRange,
  filters?: {
    status?: string;
    paymentType?: string;
    search?: string;
  }
) {
  return useQuery({
    queryKey: ["autopay-schedule", dateRange, filters],
    queryFn: async (): Promise<{ entries: AutopayEntry[]; summary: AutopaySummary }> => {
      const entries: AutopayEntry[] = [];
      const { from, before } = clubRange(dateRange);

      // 1. Bills already tried
      const attempts = await fetchAllRows<any>((start, end) => {
        let query = supabase
          .from("payment_attempts")
          .select(`
            id, amount, status, metadata, created_at, decline_code, decline_reason, failure_message, attempt_number,
            member_id, invoice_id, stripe_invoice_id, stripe_subscription_id, resolved_at, superseded_at,
            members!inner(first_name, last_name, email, phone, membership_type, gender, billing_type, next_billing_date,
              card_brand, card_last4, card_exp_month, card_exp_year, is_founding_member,
              stripe_subscription_id, annual_fee_subscription_id)
          `);
        if (from) query = query.gte("created_at", from);
        if (before) query = query.lt("created_at", before);
        return query.order("created_at").order("id").range(start, end);
      });
      const attemptById = new Map(attempts.map((pa) => [pa.id, pa]));

      for (const pa of attempts) {
        const member = pa.members;
        entries.push({
          id: pa.id,
          date: pa.created_at || "",
          member_id: pa.member_id,
          member_name: `${member.first_name || ""} ${member.last_name || ""}`.trim(),
          member_email: member.email || "",
          phone: member.phone || null,
          payment_type: billType(pa.stripe_subscription_id, Number(pa.amount) || 0, member),
          tier: extractTier(member.membership_type),
          card_info: formatCardInfo(member.card_brand, member.card_last4, member.card_exp_month, member.card_exp_year),
          amount: pa.status === "succeeded" ? billDollars(pa).net : Number(pa.amount) || 0,
          status: pa.status === "succeeded" ? "success" : pa.status === "pending" ? "pending" : "failed",
          decline_reason: pa.decline_reason || pa.failure_message || null,
          is_founding_member: member.is_founding_member || false,
        });
      }

      // 2. Bills still to come
      const members = await fetchAllRows<any>((start, end) =>
        supabase
          .from("members")
          .select(`
            id, first_name, last_name, email, phone, membership_type, gender,
            card_brand, card_last4, card_exp_month, card_exp_year, is_founding_member, billing_type,
            stripe_subscription_id, annual_fee_subscription_id, next_billing_date, next_annual_fee_date
          `)
          .in("status", ["active", "past_due"])
          .is("records_cancelled_at", null)
          .not("stripe_subscription_id", "is", null)
          .order("id")
          .range(start, end));

      const today = clubTodayDateStr();
      const firstDay = dateRange.from ? format(dateRange.from, "yyyy-MM-dd") : today;
      const lastDay = format(dateRange.to ?? addMonths(new Date(), 3), "yyyy-MM-dd");
      const isStale = (day: string | null) => !day || day < today;

      // Ask Stripe only for members whose saved date is missing or already past.
      const staleSubs = new Set<string>();
      for (const m of members) {
        if (isStale(m.next_billing_date)) staleSubs.add(m.stripe_subscription_id);
        if (m.annual_fee_subscription_id && isStale(m.next_annual_fee_date)) staleSubs.add(m.annual_fee_subscription_id);
      }
      let stripeDates: Record<string, string> = {};
      if (staleSubs.size > 0 && lastDay >= today) {
        const { data, error } = await supabase.functions.invoke("get-autopay-dates", {
          body: { subscription_ids: [...staleSubs] },
        });
        // Members without a date are counted as missing below, so a failure here is never hidden.
        if (error) console.warn("Could not read billing dates from Stripe", error);
        else stripeDates = (data ?? {}) as Record<string, string>;
      }
      const knownDay = (saved: string | null, subscriptionId: string) =>
        isStale(saved) ? stripeDates[subscriptionId]?.slice(0, 10) ?? null : saved;

      let missingDate = 0;
      for (const m of members) {
        const tier = extractTier(m.membership_type);
        const upcomingEntry = (kind: string, day: string, payment_type: BillType, amount: number): AutopayEntry => ({
          id: `upcoming-${m.id}-${kind}-${day}`,
          date: `${day}T12:00:00`,
          member_id: m.id,
          member_name: `${m.first_name} ${m.last_name}`,
          member_email: m.email,
          phone: m.phone || null,
          payment_type,
          tier,
          card_info: formatCardInfo(m.card_brand, m.card_last4, m.card_exp_month, m.card_exp_year),
          amount,
          status: "upcoming",
          decline_reason: null,
          is_founding_member: !!m.is_founding_member,
        });

        const duesDay = knownDay(m.next_billing_date, m.stripe_subscription_id);
        if (isStale(duesDay)) missingDate++;
        for (const day of duesDates({ ...m, next_billing_date: duesDay }, today, lastDay)) {
          if (day >= firstDay) entries.push(upcomingEntry("dues", day, paysYearly(m) ? "Yearly Dues" : "Monthly Dues", listPriceDues(m)));
        }

        if (m.annual_fee_subscription_id) {
          const feeDay = knownDay(m.next_annual_fee_date, m.annual_fee_subscription_id);
          const yearly = { ...m, billing_type: "annual", next_billing_date: feeDay };
          for (const day of duesDates(yearly, today, lastDay)) {
            if (day >= firstDay) entries.push(upcomingEntry("annual", day, "Annual Initiation Fee", getInitiationFee(normalizeGender(m.gender))));
          }
        }
      }

      // Sort ascending (chronological)
      entries.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

      // Apply filters
      let filtered = entries;
      if (filters?.status && filters.status !== "all") {
        filtered = filtered.filter((e) => e.status === filters.status);
      }
      if (filters?.paymentType && filters.paymentType !== "all") {
        filtered = filtered.filter((e) => e.payment_type === filters.paymentType);
      }
      if (filters?.search) {
        const s = filters.search.toLowerCase();
        filtered = filtered.filter(
          (e) =>
            e.member_name.toLowerCase().includes(s) ||
            e.member_email.toLowerCase().includes(s)
        );
      }

      // Totals count each bill once, however many times the card was tried.
      const upcoming = filtered.filter((e) => e.status === "upcoming");
      const bills = summarizeBills(filtered.flatMap((e) => attemptById.get(e.id) ?? []));

      const summary: AutopaySummary = {
        totalUpcoming: upcoming.length,
        totalUpcomingAmount: upcoming.reduce((sum, e) => sum + e.amount, 0),
        totalCollected: bills.collected,
        totalFailed: bills.unpaid,
        successRate: filters?.status && filters.status !== "all" ? null : percent(bills.bills - bills.unpaid, bills.bills),
        missingDate,
      };

      return { entries: filtered, summary };
    },
  });
}
