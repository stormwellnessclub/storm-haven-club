import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { isSpaCredit } from "@/lib/spaCredit";

export type MyGiftCardRow = {
  id: string;
  code: string;
  amount_cents: number;
  balance_cents: number;
  redeemed_cents: number;
  redemption_count: number;
  status: string;
  recipient_name: string;
  recipient_email: string;
  custom_message: string | null;
  scheduled_send_at: string | null;
  email_sent_at: string | null;
  delivered_at: string | null;
  first_redeemed_at: string | null;
  expires_at: string | null;
  created_at: string;
  payment_method: string;
  delivery_status: "scheduled" | "sent" | "delivered" | "pending";
  service_label: string | null;
  tip_cents: number;
  hide_amount: boolean;
};

/** Gift cards the signed-in person bought for others (spa credits are shown in their own section). */
export function useMyGiftCards() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["portal-gift-cards", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_my_gift_cards");
      if (error) throw error;
      return ((data ?? []) as MyGiftCardRow[]).filter((c) => !isSpaCredit(c));
    },
  });
}
