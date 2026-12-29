import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { founderDb, viewingAsAssistant } from "@/lib/founderClient";
import type { Founder } from "@/hooks/useFounder";
import { toTime } from "@/lib/founder";
import { ASKED, type CalendarRule, type OpenTime, type Proposal, type SeenCalendar, type Series } from "@/lib/founderPrivacy";

const db = founderDb;
const read = async <T,>(q: PromiseLike<{ data: any; error: any }>): Promise<T> => { const { data, error } = await q; if (error) throw new Error(error.message); return data as T; };
const failed = (e: unknown) => { toast.error("That didn’t save", { description: (e as Error).message }); return false as const; };

/** Reads the calendar exactly as the assistant's sign-in would get it. The owner's preview uses this same call. */
export const useSeenCalendar = (from: string, to: string, on = true) =>
  useQuery({ queryKey: ["founder", "seen", from, to], enabled: on, staleTime: 30_000, refetchOnWindowFocus: true, retry: 1, queryFn: () => read<SeenCalendar>(db.rpc("founder_calendar", { p_from: from, p_to: to })) });

/** Keeps an open page current on either side. */
export function useCalendarNews(on: boolean) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!on) return;
    const again = () => { for (const k of ["seen", "privacy", "proposals"]) void qc.invalidateQueries({ queryKey: ["founder", k] }); };
    const ch = supabase.channel(`founder-calendar-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "founder_calendar_tick" }, again).on("postgres_changes", { event: "*", schema: "public", table: "founder_proposals" }, again);
    ch.subscribe(); return () => { void supabase.removeChannel(ch); };
  }, [on, qc]);
}

export type Privacy = ReturnType<typeof usePrivacy>;
/** The owner's side: the rules, the times they share and what their assistant has asked for. */
export function usePrivacy(f: Founder, listen = true) {
  const qc = useQueryClient(), opts = { enabled: f.owner, staleTime: 60_000, refetchOnWindowFocus: true, retry: 1 };
  const q = useQuery({ ...opts, queryKey: ["founder", "privacy"], queryFn: async () => {
    const [rules, series, times] = await Promise.all([read<CalendarRule[]>(db.from("founder_calendar_rules").select("life,level,hidden")), read<Series[]>(db.from("founder_series").select("id,visibility,share_show,share_words").limit(1000)), read<OpenTime[]>(db.from("founder_open_times").select("id,day,start_time,end_time,note").gte("day", f.today).order("day").order("start_time"))]);
    return { rules, series, times };
  } });
  const asked = useQuery({ ...opts, queryKey: ["founder", "proposals"], queryFn: async () => (await read<any[]>(db.from("founder_proposals").select("*").eq("status", "waiting").order("day").order("start_time"))).map((p): Proposal => { const [h, m] = p.start_time.split(":").map(Number); return { ...p, start: h * 60 + m, change: !!p.item_id }; }) });
  useCalendarNews(f.owner && listen);
  const again = () => Promise.all(["privacy", "seen", "proposals", "mine"].map((k) => qc.invalidateQueries({ queryKey: ["founder", k] })));
  const run = async (p: PromiseLike<{ data: any; error: any }>, said?: string) => { try { await read(p); await again(); if (said) toast(said); return true; } catch (e) { await again(); return failed(e); } };
  return {
    rules: q.data?.rules ?? [], series: q.data?.series ?? [], times: q.data?.times ?? [], asked: asked.data ?? [], loading: q.isLoading, error: (q.error ?? asked.error) as Error | null, retry: () => void again(),
    setRule: (life: string, o: Partial<CalendarRule>) => run(db.from("founder_calendar_rules").update(o).eq("life", life).select("life").single()),
    addTimes: (l: { day: string; start: number; end: number; note: string | null }[]) => run(db.from("founder_open_times").insert(l.map((x) => ({ day: x.day, start_time: toTime(x.start), end_time: toTime(x.end), note: x.note })))),
    removeTime: (id: string) => run(db.from("founder_open_times").delete().eq("id", id)),
    /** Returns the names it clashes with when it can't go straight in. */
    answer: async (id: string, yes: boolean, o: { words?: string; life?: string; visibility?: string | null; anyway?: boolean } = {}): Promise<{ ok: boolean; with?: string[] }> => {
      try { const r = await read<{ ok: boolean; with?: string[] }>(db.rpc("founder_proposal_answer", { p_id: id, p_yes: yes, p_words: o.words ?? null, p_life: o.life ?? "office", p_visibility: o.visibility ?? "shared", p_anyway: !!o.anyway })); if (r.ok) { await again(); toast(yes ? "It is on your calendar, and your assistant knows" : "Your assistant has your answer"); } return r; }
      catch (e) { failed(e); await again(); return { ok: false }; }
    },
  };
}

/** The assistant's side. Each returns true when it went through; the words to show come back otherwise. */
export function useAsking() {
  const qc = useQueryClient(), again = () => qc.invalidateQueries({ queryKey: ["founder", "seen"] });
  const call = async (fn: string, args: object): Promise<true | string> => {
    if (viewingAsAssistant) return "You are looking at your assistant’s page. Nothing was changed.";
    try { const r = await read<{ ok: boolean; why?: "taken" | "limit" } | null>(db.rpc(fn, args)); await again(); return !r || r.ok ? true : ASKED[r.why ?? "taken"]; } catch (e) { return (e as Error).message; }
  };
  return {
    propose: (o: { title: string; note: string; day: string; start: number; minutes: number; item?: string | null }) => call("founder_propose", { p_title: o.title, p_note: o.note || null, p_day: o.day, p_start: toTime(o.start), p_minutes: o.minutes, p_item: o.item ?? null }),
    change: (id: string, o: { title: string; note: string; day: string; start: number | null; minutes: number }) => call("founder_calendar_change", { p_item: id, p_title: o.title, p_note: o.note || null, p_day: o.day, p_start: o.start == null ? null : toTime(o.start), p_minutes: o.minutes }),
    withdraw: (id: string) => call("founder_proposal_withdraw", { p_id: id }),
  };
}
