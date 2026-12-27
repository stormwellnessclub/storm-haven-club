import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useClubClasses, type Founder } from "@/hooks/useFounder";
import type { Team } from "@/hooks/useFounderAgents";
import { addDays, plural, type PrivateItem, type SharedItem } from "@/lib/founder";
import { callTask, dailyPost, finishedLately, readyWork, wroteToday, yourDecisions, type Piece, type Settled, type WaitingRecords, type Work } from "@/lib/founderWork";

const db = supabase as any;
const rows = async <T,>(q: PromiseLike<{ data: any; error: any }>): Promise<T[]> => { const { data, error } = await q; if (error) throw new Error(error.message); return data ?? []; };
const skipKey = (day: string) => `founder-later-${day}`;
const readSkips = (day: string): string[] => { try { return JSON.parse(localStorage.getItem(skipKey(day)) ?? "[]"); } catch { return []; } };

async function loadWaiting(): Promise<WaitingRecords> {
  const [invites, training, spa, booked, privates, people, apps] = await Promise.all([
    rows<any>(db.from("membership_interest").select("id,created_at,first_name,last_name,membership_tier,referred_by_member,note").eq("status", "new").order("created_at").limit(200)),
    rows<any>(db.from("training_requests").select("id,created_at,full_name,email,service,goals,preferred_times,request_status,converted_at").eq("request_kind", "inquiry").eq("status", "new").order("created_at", { ascending: false }).limit(300)),
    rows<any>(db.from("spa_service_requests").select("id,created_at,name,service_name,requested_date,requested_time,alt_date,message").eq("status", "new").order("created_at").limit(200)),
    rows<any>(db.rpc("staff_spa_request_existing_bookings")),
    rows<any>(db.from("private_event_requests").select("id,created_at,first_name,last_name,event_type,preferred_date,preferred_time,guest_count,spaces,notes").eq("status", "new").order("created_at").limit(200)),
    rows<any>(db.rpc("admin_person_activity").eq("member_status", "active").select("user_id,first_name,last_name,last_class_date,last_spa_date,last_recovery_at,last_cafe_at,last_pt_at,last_checkin_at")),
    db.from("membership_applications").select("id", { count: "exact", head: true }).eq("status", "pending") as Promise<{ count: number | null; error: any }>,
  ]);
  if (apps.error) throw new Error(apps.error.message);
  const has = new Set(booked.map((b) => b.request_id));
  return {
    invites, training, privates, applications: apps.count ?? 0, spa: spa.map((r) => ({ ...r, booked: has.has(r.id) })),
    quiet: people.filter((p) => p.user_id).map((p) => ({ user_id: p.user_id, name: `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim() || "No name on file",
      last: [p.last_class_date, p.last_spa_date, p.last_recovery_at, p.last_cafe_at, p.last_pt_at, p.last_checkin_at].filter(Boolean).map((d: string) => d.slice(0, 10)).sort().pop() ?? null })),
  };
}
async function invite(id: string): Promise<string | null> {
  const { error } = await supabase.functions.invoke("membership-invite", { body: { action: "send", id } });
  if (!error) return null;
  try { return (await (error as any).context.json())?.error ?? error.message; } catch { return error.message; }
}
async function reply(p: Piece, words: string): Promise<string | null> {
  const { data, error } = await supabase.functions.invoke("founder-reply", { body: { kind: p.kind, id: p.id, words } });
  return error ? "The club’s site didn’t answer. Check whether it went out before trying again." : data?.error ?? null;
}

/** The finished work, and what a yes or a no does with it. Owner only. */
export function useFounderWork(f: Founder, team: Team) {
  const qc = useQueryClient(), [skips, setSkips] = useState<string[]>([]), [busy, setBusy] = useState<{ key: string; at: number; of: number } | null>(null), [problems, setProblems] = useState<Record<string, string>>({});
  useEffect(() => setSkips(readSkips(f.today)), [f.today]);
  const waiting = useQuery({ queryKey: ["founder", "waiting-people"], enabled: f.owner, staleTime: 60_000, refetchOnWindowFocus: true, retry: 1, queryFn: loadWaiting });
  const settled = useQuery({ queryKey: ["founder", "settled"], enabled: f.owner, staleTime: 60_000, refetchOnWindowFocus: true, retry: 1, queryFn: () => rows<Settled>(db.from("founder_work_done").select("key,kind,decision,decided_at").order("decided_at", { ascending: false }).limit(1000)) });
  const classes = useClubClasses(f.today, addDays(f.today, 6));
  // Without the record of past answers nothing may be offered: it could be sent twice.
  const safe = settled.isSuccess, people = safe ? waiting.data ?? null : null;
  const work = useMemo(() => readyWork(team.view, people, safe ? team.runs : [], new Set((settled.data ?? []).map((x) => x.key)), skips), [team.view, team.runs, people, safe, settled.data, skips]);
  const decisions = yourDecisions(team.view, people, skips);

  /* Daily writing: one post a day, only when the owner has turned it on. */
  const on = !!f.data.settings?.daily_writing, tried = useRef(""), post = dailyPost(team.view, classes.data ?? []);
  useEffect(() => {
    if (!f.owner || !on || !post || team.loading || team.off || tried.current === f.today || wroteToday(team.runs, f.today) || team.working("marketing")) return;
    tried.current = f.today;
    void team.ask("marketing", post);
  }, [f.owner, f.today, on, post, team]);

  const refresh = () => Promise.all(["waiting-people", "settled"].map((k) => qc.invalidateQueries({ queryKey: ["founder", k] })).concat(["spa-service-requests", "membership-interest-count", "private-event-requests"].map((k) => qc.invalidateQueries({ queryKey: [k] }))));
  const note = async (l: Piece[], decision: "no" | "given" | "sent") => {
    const keys = new Map(l.flatMap((p) => [p.key, ...(p.also ?? [])].map((k) => [k, p.kind] as const)));
    const { error } = await db.from("founder_work_done").insert([...keys].map(([key, kind]) => ({ key, kind, decision })));
    if (error) throw new Error(error.message);
    return [...keys.keys()];
  };
  const skip = (key: string) => { const next = [...skips, key]; setSkips(next); try { localStorage.setItem(skipKey(f.today), JSON.stringify(next)); } catch { /* it comes back on reload */ } };

  const yes = async (w: Work, pieces: Piece[], words: Record<string, string>) => {
    if (busy) return;
    setBusy({ key: w.key, at: 0, of: w.type === "do" ? 1 : pieces.length });
    try {
      if (w.type === "do") await f.run(w.action);
      else if (w.type === "hand") {
        const made = w.key === "quiet" ? [callTask(pieces, team.view)] : pieces.map((p) => ({ ...p.task!, note: words[p.id] ?? p.words }));
        const mine = made.filter((t) => t.assigned === "owner"), theirs = made.filter((t) => t.assigned !== "owner");
        // Noted first, so a second yes can't hand the same work over twice.
        const keys = await note(pieces, "given");
        try {
          if (mine.length) await f.act.addMine(mine.map(({ assigned: _a, ...t }) => t) as Partial<PrivateItem>[]);
          if (theirs.length) await f.act.addShared(theirs as Partial<SharedItem>[]);
        } catch (e) { await db.from("founder_work_done").delete().in("key", keys); throw e; }
        toast(mine.length ? "It is on your list" : "Your assistant has it");
      } else {
        let sent = 0; const wrong: Record<string, string> = {}, tasks: Partial<SharedItem>[] = [];
        for (const [i, p] of pieces.entries()) {
          setBusy({ key: w.key, at: i + 1, of: pieces.length });
          const problem = p.kind === "invite" ? await invite(p.id) : await reply(p, words[p.id] ?? p.words!);
          if (problem) { wrong[p.key] = problem; continue; }
          sent++;
          if (p.kind === "invite") await note([p], "sent").catch(() => undefined);
          if (p.task) tasks.push(p.task);
        }
        setProblems((x) => ({ ...x, ...wrong }));
        if (tasks.length) await f.act.addShared(tasks).catch(() => undefined);
        if (sent) toast(w.key === "invite" ? `${plural(sent, "invitation")} sent` : `${plural(sent, "reply", "replies")} sent`);
        if (Object.keys(wrong).length) toast.error(`${Object.keys(wrong).length} didn’t go out. The reason is beside each name.`);
      }
    } catch (e) { toast.error("That didn’t go through", { description: (e as Error).message }); }
    await refresh();
    setBusy(null);
  };
  const no = async (w: Work) => {
    if (w.type === "do" || w.key === "quiet") return skip(w.key);
    try {
      const keys = await note(w.pieces, "no");
      toast(w.type === "send" ? "Nothing was sent" : "Put aside", { action: { label: "Undo", onClick: () => { void db.from("founder_work_done").delete().in("key", keys).then(refresh); } } });
    } catch (e) { toast.error("That didn’t save", { description: (e as Error).message }); }
    await refresh();
  };
  return { work, decisions, yes, no, busy, problems, finished: finishedLately(settled.data ?? [], f.today), loading: waiting.isLoading || settled.isLoading, error: (settled.error ?? waiting.error) as Error | null, retry: () => void refresh(), writing: { on, set: (v: boolean) => f.quiet(f.act.setSettings({ daily_writing: v })) } };
}
export type ReadyWork = ReturnType<typeof useFounderWork>;
