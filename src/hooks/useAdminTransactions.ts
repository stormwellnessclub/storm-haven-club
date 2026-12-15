 import { useMemo } from "react";
 import { useQuery } from "@tanstack/react-query";
 import { supabase } from "@/integrations/supabase/client";
 import { format, subDays } from "date-fns";
 import { useUserRoles } from "@/hooks/useUserRoles";
 import { useFailedBillStats } from "@/hooks/usePaymentTracking";
 import { clubMonthStartDateStr, clubTodayDateStr } from "@/lib/clubTime";
 import { billDollars, chargeDollars, chargeMethodLabel } from "@/lib/paymentTracking";
 import { fetchRevenueSummary, isEarnedArea, sumRows } from "@/lib/revenueLedger";
 
 interface Transaction {
   id: string;
   source: "manual_charge" | "payment_attempt";
   member_name: string;
   member_id: string | null;
   type: string;
   amount: number;
   refunded: number;
   status: string;
   created_at: string;
   date: string;
   payment_method: string;
   stripe_payment_intent_id: string | null;
 }
 
 interface TransactionStats {
   /** undefined while loading, null when it could not be loaded. */
   revenueToday: number | null | undefined;
   revenueThisMonth: number | null | undefined;
   activeSubscriptions: number | null | undefined;
   /** Bills from the last 30 days still unpaid. */
   failedPayments: number | null | undefined;
 }
 
 export function useAdminTransactions() {
   // Fetch manual charges (real transactions from admin charges)
   const { data: manualCharges, isLoading: chargesLoading, error: chargesError } = useQuery({
     queryKey: ["admin-transactions-manual-charges"],
     queryFn: async () => {
       console.log("[useAdminTransactions] Fetching manual_charges...");
       const { data, error } = await supabase
         .from("manual_charges")
         .select(`
           id,
           amount,
           description,
           status,
           metadata,
           created_at,
           stripe_payment_intent_id,
           member_id,
           members!manual_charges_member_id_fkey (
             first_name,
             last_name
           )
         `)
         .order("created_at", { ascending: false })
         .limit(100);
 
       if (error) {
         console.error("[useAdminTransactions] manual_charges error:", error);
         throw error;
       }
       
       console.log("[useAdminTransactions] manual_charges result:", data?.length || 0, "records");
       return data || [];
     },
   });
 
   // Fetch payment attempts (subscription payments, both successful and failed)
   const { data: paymentAttempts, isLoading: attemptsLoading, error: attemptsError } = useQuery({
     queryKey: ["admin-transactions-payment-attempts"],
     queryFn: async () => {
       console.log("[useAdminTransactions] Fetching payment_attempts...");
       const { data, error } = await supabase
         .from("payment_attempts")
         .select(`
           id,
           amount,
           status,
           metadata,
           created_at,
           stripe_payment_intent_id,
           invoice_number,
           member_id,
           members!payment_attempts_member_id_fkey (
             first_name,
             last_name
           )
         `)
         .order("created_at", { ascending: false })
         .limit(100);
 
       if (error) {
         console.error("[useAdminTransactions] payment_attempts error:", error);
         throw error;
       }
       
       console.log("[useAdminTransactions] payment_attempts result:", data?.length || 0, "records");
       return data || [];
     },
   });
 
   // The list above is only the latest 100 of each kind, so totals are read separately.
   const { hasAnyRole } = useUserRoles();
   const canSeeRevenue = hasAnyRole(["super_admin", "admin", "manager"]);
   const { data: revenue, isError: revenueError } = useQuery({
     queryKey: ["admin-transactions-revenue", clubTodayDateStr()],
     enabled: canSeeRevenue,
     queryFn: async () => {
       const today = clubTodayDateStr();
       const noon = (day: string) => new Date(`${day}T12:00:00`);
       const rows = (await fetchRevenueSummary(noon(clubMonthStartDateStr()), noon(today))).filter((r) => isEarnedArea(r.area));
       return { today: sumRows(rows.filter((r) => r.business_date === today)).net, month: sumRows(rows).net };
     },
   });

   const { data: subscriptionCount, isError: subscriptionError } = useQuery({
     queryKey: ["admin-transactions-subscription-count"],
     queryFn: async () => {
       const { count, error } = await supabase
         .from("members")
         .select("id", { count: "exact", head: true })
         .not("stripe_subscription_id", "is", null)
         .is("records_cancelled_at", null)
         .eq("status", "active");
       if (error) throw error;
       return count ?? 0;
     },
   });

   const failedRange = useMemo(() => {
     const today = new Date(`${clubTodayDateStr()}T12:00:00`);
     return { from: subDays(today, 29), to: today };
   }, []);
   const { data: failedBills, isError: failedError } = useFailedBillStats(failedRange);

   // Transform data into unified transaction format
   const transactions: Transaction[] = [
     // Manual charges
     ...(manualCharges?.map((charge: any) => ({
       id: charge.id,
       source: "manual_charge" as const,
       member_name: charge.members
         ? `${charge.members.first_name || ""} ${charge.members.last_name || ""}`.trim() || "Unknown"
         : "Unknown",
       member_id: charge.member_id,
       type: charge.description || "Manual Charge",
       amount: chargeDollars(charge).paid,
       refunded: chargeDollars(charge).refunded,
       status: charge.status,
       created_at: charge.created_at,
       date: format(new Date(charge.created_at), "MMM d, yyyy"),
       payment_method: chargeMethodLabel(charge.description, "Card on file"),
       stripe_payment_intent_id: charge.stripe_payment_intent_id,
     })) || []),
     // Payment attempts (subscription payments)
     ...(paymentAttempts?.map((attempt: any) => ({
       id: attempt.id,
       source: "payment_attempt" as const,
       member_name: attempt.members
         ? `${attempt.members.first_name || ""} ${attempt.members.last_name || ""}`.trim() || "Unknown"
         : "Unknown",
       member_id: attempt.member_id,
       type: attempt.invoice_number ? `Invoice ${attempt.invoice_number}` : "Subscription Payment",
       amount: billDollars(attempt).paid,
       refunded: billDollars(attempt).refunded,
       status: attempt.status,
       created_at: attempt.created_at,
       date: format(new Date(attempt.created_at), "MMM d, yyyy"),
       payment_method: "Subscription",
       stripe_payment_intent_id: attempt.stripe_payment_intent_id,
     })) || []),
   ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
 
   const stats: TransactionStats = {
     revenueToday: revenueError ? null : revenue?.today,
     revenueThisMonth: revenueError ? null : revenue?.month,
     activeSubscriptions: subscriptionError ? null : subscriptionCount,
     failedPayments: failedError ? null : failedBills?.unpaid,
   };

   return {
     transactions,
     stats,
     canSeeRevenue,
     isLoading: chargesLoading || attemptsLoading,
     error: chargesError || attemptsError,
   };
 }