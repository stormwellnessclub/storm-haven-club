import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { founderDb } from "@/lib/founderClient";
import type { Health, RecordKey, RecordList } from "@/lib/founderRecords";

const read = async <T,>(fn: string, args?: object): Promise<T> => { const { data, error } = await (founderDb as any).rpc(fn, args); if (error) throw new Error(error.message); return data as T; };
export const useRecords = (what: RecordKey, from: string, to: string) =>
  useQuery({ queryKey: ["founder", "records", what, from, to], staleTime: 60_000, refetchOnWindowFocus: true, retry: 1, queryFn: () => read<RecordList>("founder_records", { p_what: what, p_from: from, p_to: to }) });
export const useHealth = () => useQuery({ queryKey: ["founder", "health"], staleTime: 60_000, refetchOnWindowFocus: true, retry: 1, queryFn: () => read<Health>("founder_health") });

export const noteProblem = (where: string, what: "page not found" | "did not load") => { void (founderDb as any).rpc("founder_note_problem", { p_where: where, p_what: what }).then(() => undefined, () => undefined); };
/** Any dashboard request that fails is written down for System health, unless the computer is simply offline. */
export function useProblemWatch(on: boolean) {
  const qc = useQueryClient();
  useEffect(() => on ? qc.getQueryCache().subscribe((e) => {
    if (e.type !== "updated" || e.action.type !== "error" || !navigator.onLine) return;
    const [a, b] = e.query.queryKey; if (a === "founder" && typeof b === "string") noteProblem(b, "did not load");
  }) : undefined, [on, qc]);
}
