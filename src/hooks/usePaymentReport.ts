import { useQuery } from "@tanstack/react-query";
import { format, subDays } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllRows } from "@/lib/fetchAllRows";
import { clubTodayDateStr } from "@/lib/clubTime";
import { cardStatusOn, clubRange, summarizeBills, type AttemptRow } from "@/lib/paymentTracking";
import { fetchRevenueSummary, isEarnedArea, sumRows } from "@/lib/revenueLedger";

const clubToday = () => new Date(`${clubTodayDateStr()}T12:00:00`);

function fetchMemberBillAttempts(days: number) {
  const today = clubToday();
  const { from } = clubRange({ from: subDays(today, days - 1) });
  return fetchAllRows<AttemptRow>((start, end) =>
    supabase
      .from("payment_attempts")
      .select("id, amount, status, metadata, member_id, created_at, invoice_id, stripe_invoice_id, decline_code, attempt_number, resolved_at, superseded_at")
      .not("member_id", "is", null)
      .gte("created_at", from!)
      .order("created_at")
      .order("id")
      .range(start, end));
}

/** Club revenue and member bills for the last `days` club days, today included. */
export function usePaymentReport(days: number) {
  return useQuery({
    queryKey: ["payment-report", days, clubTodayDateStr()],
    queryFn: async () => {
      const today = clubToday();
      const [ledger, attempts] = await Promise.all([
        fetchRevenueSummary(subDays(today, days - 1), today),
        fetchMemberBillAttempts(days),
      ]);
      return {
        revenue: sumRows(ledger.filter((r) => isEarnedArea(r.area))).net,
        bills: summarizeBills(attempts),
        pending: attempts.filter((a) => a.status === "pending").length,
      };
    },
  });
}

export interface MemberHealth {
  active: number;
  pastDue: number;
  frozen: number;
  /** Active, past due and frozen. */
  current: number;
  cancelledEver: number;
  /** Current members whose bill failed in the last 7 days and is still unpaid. */
  unpaidThisWeek: number;
  /** Members with two or more unpaid tries in the last 30 days. */
  repeatedFailures: number;
  cardExpired: number;
  cardExpiringSoon: number;
}

export function useMemberHealth() {
  return useQuery({
    queryKey: ["member-health", clubTodayDateStr()],
    queryFn: async (): Promise<MemberHealth> => {
      const today = clubTodayDateStr();
      const nextMonth = format(subDays(clubToday(), -30), "yyyy-MM-dd");
      const [members, attempts] = await Promise.all([
        fetchAllRows<any>((start, end) =>
          supabase
            .from("members")
            .select("id, status, records_cancelled_at, stripe_subscription_id, card_last4, card_exp_month, card_exp_year")
            .order("id")
            .range(start, end)),
        fetchMemberBillAttempts(30),
      ]);

      const onRoll = members.filter((m) => !m.records_cancelled_at);
      const count = (status: string) => onRoll.filter((m) => m.status === status).length;
      const billed = onRoll.filter((m) => ["active", "past_due"].includes(m.status) && m.stripe_subscription_id);
      const cards = billed.map((m) => cardStatusOn(m, today, nextMonth));

      const unpaidTries = attempts.filter((a) => ["failed", "requires_action"].includes(a.status) && !a.resolved_at && !a.superseded_at);
      const currentIds = new Set(onRoll.filter((m) => ["active", "past_due", "frozen"].includes(m.status)).map((m) => m.id));
      const tries = new Map<string, number>();
      for (const a of unpaidTries) {
        if (a.member_id && currentIds.has(a.member_id)) tries.set(a.member_id, (tries.get(a.member_id) ?? 0) + 1);
      }
      const weekStart = clubRange({ from: subDays(clubToday(), 6) }).from!;
      const thisWeek = unpaidTries.filter((a) => a.member_id && currentIds.has(a.member_id) && new Date(a.created_at!) >= new Date(weekStart));

      const active = count("active");
      const pastDue = count("past_due");
      const frozen = count("frozen");
      return {
        active,
        pastDue,
        frozen,
        current: active + pastDue + frozen,
        cancelledEver: members.filter((m) => m.status === "cancelled" || m.records_cancelled_at).length,
        unpaidThisWeek: new Set(thisWeek.map((a) => a.member_id)).size,
        repeatedFailures: [...tries.values()].filter((n) => n >= 2).length,
        cardExpired: cards.filter((c) => c === "expired").length,
        cardExpiringSoon: cards.filter((c) => c === "expiring").length,
      };
    },
  });
}
