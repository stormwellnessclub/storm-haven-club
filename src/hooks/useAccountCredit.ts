import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type AccountCreditEntry = {
  id: string;
  amount_cents: number;
  kind: string;
  status: string;
  description: string | null;
  created_at: string;
};

/** Storm account credit for a user (own account, or any account for staff). */
export function useAccountCredit(userId: string | null | undefined) {
  return useQuery({
    queryKey: ["account-credit", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("account_credit_ledger")
        .select("id, amount_cents, kind, status, description, created_at")
        .eq("user_id", userId!)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      const rows = (data ?? []) as AccountCreditEntry[];
      const balanceCents = rows
        .filter((r) => r.status === "posted" || r.status === "pending")
        .reduce((s, r) => s + r.amount_cents, 0);
      return { balanceCents, rows };
    },
  });
}

export const creditMoney = (c: number) => `$${(c / 100).toFixed(2)}`;
