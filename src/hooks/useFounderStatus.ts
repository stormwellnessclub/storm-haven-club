import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { founderDb } from "@/lib/founderClient";
import type { Side } from "@/lib/founder";

export type Module = "tasks" | "shared" | "calendar" | "events" | "messages" | "marketing" | "agents";
export type Level = "none" | "view" | "work";
export type FounderStatus = { side: Side | null; can_claim: boolean; assistant_set: boolean; suspended?: boolean; viewing?: boolean; name?: string | null; can?: Partial<Record<Module, Level>> | null };

/** Who this login is on the Founder dashboard. The database decides; the page only follows. */
export function useFounderStatus(enabled = true) {
  const { user } = useAuth();
  return useQuery({ queryKey: ["founder", "status", user?.id], enabled: enabled && !!user, staleTime: 5 * 60_000, retry: 1,
    queryFn: async () => { const { data, error } = await founderDb.rpc("founder_status"); if (error) throw new Error(error.message); return data as FounderStatus; } });
}
