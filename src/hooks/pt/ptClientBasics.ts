import { supabase } from "@/integrations/supabase/client";

export interface PTClientBasics {
  name: string;
  passes: {
    id: string; user_id: string; pack_name: string | null; sessions_total: number | null;
    sessions_remaining: number | null; expires_at: string | null; status: "active";
  }[];
}

/**
 * Names and sessions left for training clients. Trainers cannot read member, profile or package
 * records directly, so their screens fill the gaps from this. An empty map if it is not available.
 */
export async function fetchPTClientBasics(): Promise<Map<string, PTClientBasics>> {
  const map = new Map<string, PTClientBasics>();
  // Lists stop at 1,000 rows, so read in pages.
  for (let from = 0; ; from += 1000) {
    const { data, error } = await (supabase as any).rpc("pt_team_client_basics")
      .order("user_id").order("pass_id").range(from, from + 999);
    if (error) { console.warn("[pt] client names unavailable:", error.message); return map; }
    for (const r of data ?? []) {
      const row = map.get(r.user_id) ?? { name: r.name, passes: [] };
      if (r.pass_id) row.passes.push({
        id: r.pass_id, user_id: r.user_id, pack_name: r.pack_name, sessions_total: r.sessions_total,
        sessions_remaining: r.sessions_remaining, expires_at: r.expires_at, status: "active",
      });
      map.set(r.user_id, row);
    }
    if ((data ?? []).length < 1000) return map;
  }
}

/** Uses the packages the page read itself; when it could read none, the ones from the shared list. */
export function passesOr(read: any[] | null | undefined, basics: Map<string, PTClientBasics>, userId?: string): any[] {
  if (read?.length) return read;
  if (userId) return basics.get(userId)?.passes ?? [];
  return [...basics.values()].flatMap((b) => b.passes);
}
