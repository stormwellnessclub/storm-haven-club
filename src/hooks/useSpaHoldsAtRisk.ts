import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { SpaHoldRow } from "@/lib/spaHolds";

const KEY = ["spa-holds-at-risk"];
const SETTINGS_KEY = ["spa-setup-settings"];

/** Upcoming spa appointments still missing an account, waiver, card or intake (decided by the database). */
export function useSpaHoldsAtRisk() {
  return useQuery({
    queryKey: KEY,
    queryFn: async (): Promise<SpaHoldRow[]> => {
      const { data, error } = await (supabase.rpc as any)("staff_spa_holds_at_risk");
      if (error) throw error;
      return (data ?? []) as SpaHoldRow[];
    },
    staleTime: 0,
    refetchInterval: 60000,
  });
}

/** Staff "Resend": one text + one email naming only the steps still missing. */
export function useResendSpaSetup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (appointmentId: string) => {
      const { data, error } = await supabase.functions.invoke("spa-setup-nudge", { body: { appointment_id: appointmentId } });
      if (error) throw error;
      return data as { ok: boolean; reason: string; email?: boolean; sms?: boolean; note?: string | null };
    },
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useSpaSetupSettings(enabled: boolean) {
  return useQuery({
    queryKey: SETTINGS_KEY,
    enabled,
    queryFn: async () => {
      const { data, error } = await (supabase.from as any)("spa_setup_settings").select("auto_client_messages, owner_alerts").maybeSingle();
      if (error) throw error;
      return { auto: data?.auto_client_messages === true, ownerAlerts: data?.owner_alerts !== false };
    },
  });
}

export function useSetSpaAutoSetupMessages() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (auto: boolean) => {
      const { error } = await (supabase.rpc as any)("staff_set_spa_setup_messages", { _auto: auto });
      if (error) throw error;
    },
    onSettled: () => qc.invalidateQueries({ queryKey: SETTINGS_KEY }),
  });
}
