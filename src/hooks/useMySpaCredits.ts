import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { usableSpaCredits } from "@/lib/spaCredit";

export interface SpaCreditRow { id: string; code: string; amount_cents: number; balance_cents: number; status: string; service_label: string | null; created_at: string; expires_at: string | null }

export function useMySpaCredits() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["my-spa-credits", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_my_gift_cards");
      if (error) throw error;
      return usableSpaCredits((data ?? []) as SpaCreditRow[]);
    },
  });
}
