import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { founderDb } from "@/lib/founderClient";
import { useClubClasses, type Founder } from "@/hooks/useFounder";
import { useEventNumbers } from "@/hooks/useEventNumbers";
import { operationsRpc } from "@/hooks/useOperations";
import type { CampaignResult } from "@/lib/founderMarketing";
import { addDays, detroitParts, toMinutes, type PrivateItem, type SharedItem } from "@/lib/founder";
import { agentBrief, inMarketing, taskRow, type AgentKey, type AgentRun, type AgentTask, type AgentView, type ClubDay, type Waiting } from "@/lib/founderAgents";

const db = founderDb;
const gone = /cancel|no.?show|declin/i;

/** Today at the club. Spa and training are read for the owner only; anything that fails to load is null, never zero. */
export function useClubDay(f: Founder): ClubDay & { problem: boolean; retry: () => void } {
  const { today, owner } = f, classes = useClubClasses(today, addDays(today, 6));
  const opts = { enabled: owner, staleTime: 60_000, refetchOnWindowFocus: true, refetchInterval: 5 * 60_000, retry: 1 };
  const spa = useQuery({ ...opts, queryKey: ["founder", "spa-day", today], queryFn: async () => {
    const { data, error } = await db.from("spa_appointments").select("id,appointment_time,duration_minutes,service_name,status").eq("appointment_date", today).order("appointment_time");
    if (error) throw error;
    return (data as any[]).filter((x) => !gone.test(x.status)).map((x) => { const start = toMinutes(x.appointment_time)!; return { id: x.id, start, end: start + (x.duration_minutes ?? 60), title: x.service_name, detail: "Spa appointment" }; });
  } });
  const training = useQuery({ ...opts, queryKey: ["founder", "training-day", today], queryFn: async () => {
    const { data, error } = await db.from("pt_appointments").select("id,starts_at,duration_minutes,status").in("status", ["scheduled", "completed"]).eq("is_waitlist", false).gte("starts_at", `${today}T00:00:00Z`).lte("starts_at", `${addDays(today, 1)}T12:00:00Z`).order("starts_at");
    if (error) throw error;
    return (data as any[]).map((x) => ({ x, p: detroitParts(x.starts_at) })).filter(({ p }) => p.date === today).map(({ x, p }) => ({ id: x.id, start: p.minutes, end: p.minutes + (x.duration_minutes ?? 60), title: "Training", detail: x.status === "completed" ? "Training session, finished" : "Training session" }));
  } });
  const checkins = useQuery({ ...opts, queryKey: ["founder", "checkins", today], queryFn: async () => {
    const { data, error } = await db.from("check_ins").select("checked_in_at").gte("checked_in_at", `${today}T00:00:00Z`).limit(1000);
    if (error) throw error;
    return (data as any[]).filter((x) => detroitParts(x.checked_in_at).date === today).length;
  } });
  const all = classes.data;
  const marks = useMemo(() => all?.filter((c) => c.date === today).map((c) => ({ id: c.id, start: c.start, end: c.end, title: c.name, detail: c.teacher ? `with ${c.teacher}` : "Class", booked: c.booked, spots: c.spots })) ?? null, [all, today]);
  const week = useMemo(() => all ? Array.from({ length: 7 }, (_, i) => { const date = addDays(today, i), l = all.filter((c) => c.date === date); return { date, classes: l.length, booked: l.reduce((n, c) => n + c.booked, 0), spots: l.reduce((n, c) => n + c.spots, 0) }; }) : null, [all, today]);
  return { classes: marks, week, spa: spa.data ?? null, training: training.data ?? null, checkedIn: checkins.data ?? null,
    problem: classes.isError || spa.isError || training.isError || checkins.isError, retry: () => { void classes.refetch(); if (owner) { void spa.refetch(); void training.refetch(); void checkins.refetch(); } } };
}

/** What is waiting for an answer at the club. Mounted for the owner only. A count that fails to load is null, never zero. */
export function useWaiting(): Waiting {
  const opts = { refetchInterval: 5 * 60_000, refetchOnWindowFocus: true, staleTime: 60_000, retry: 1 };
  const duties = useQuery({ ...opts, queryKey: ["founder", "duties"], retry: false, queryFn: async () => {
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Detroit" });
    const r = await operationsRpc<{ departments: { overdue: number; issues: number }[] }>("operations_report", { p_from: today, p_to: today });
    return r.departments.reduce((n, d) => n + Number(d.overdue), 0);
  } });
  const counts = useQuery({ ...opts, queryKey: ["founder", "waiting-counts"], queryFn: async () => {
    const one = async (q: PromiseLike<{ count: number | null; error: unknown }>) => { const { count, error } = await q; return error ? null : count; };
    const head = (t: string) => db.from(t).select("id", { count: "exact", head: true });
    const [payments, spa, memberships, privateEvents] = await Promise.all([one(head("payment_attempts").eq("status", "failed").is("resolved_at", null)), one(head("spa_service_requests").eq("status", "new")), one(head("membership_interest").eq("status", "new")), one(head("private_event_requests").eq("status", "new"))]);
    return { payments, spa, memberships, privateEvents };
  } });
  return { payments: null, spa: null, memberships: null, privateEvents: null, ...counts.data, duties: duties.data ?? null };
}

/** The agents, their finished work, and the one way to ask them for something. Lives in the shell so work carries on while pages change. */
export function useTeam(f: Founder, waiting: Waiting | null, marketing = false) {
  const qc = useQueryClient(), club = useClubDay(f), numbers = useEventNumbers(f).data ?? {}, [busy, setBusy] = useState<Partial<Record<AgentKey, string>>>({}), [problems, setProblems] = useState<Partial<Record<AgentKey, { ask: string; text: string }>>>({});
  /** How the last emails did, as counts only. Read while the marketing pages are open. */
  const campaigns = useQuery({ queryKey: ["founder", "campaign-results"], enabled: f.owner && marketing, staleTime: 10 * 60_000, retry: 1, queryFn: async () => {
    const { data, error } = await db.from("marketing_campaigns").select("id,name,sent_at").eq("status", "sent").eq("send_email", true).order("sent_at", { ascending: false }).limit(5);
    if (error) throw new Error(error.message);
    const l = await Promise.all((data as any[]).filter((c) => c.sent_at).map(async (c) => { const r = await db.rpc("campaign_email_results", { p_campaign_id: c.id }); return r.error || !r.data?.sent ? null : { name: c.name, date: detroitParts(c.sent_at).date, sent: r.data.sent, opened: r.data.opened, clicked: r.data.clicked }; }));
    return l.filter(Boolean) as CampaignResult[];
  } });
  const view: AgentView = { side: f.side, data: f.data, numbers, waiting, club, campaigns: campaigns.data ?? null };
  const key = ["founder", "agent-runs", f.side];
  const runs = useQuery({ queryKey: key, staleTime: 60_000, refetchOnWindowFocus: true, retry: 1,
    refetchInterval: (q) => ((q.state.data as AgentRun[] | undefined)?.some((r) => r.status === "working" && Date.now() - Date.parse(r.created_at) < 180_000) ? 5_000 : false),
    queryFn: async () => { const { data, error } = await db.from("founder_agent_runs").select("id,agent,ask,status,result,problem,taken,seen_at,created_at").is("removed_at", null).order("created_at", { ascending: false }).limit(60); if (error) throw new Error(error.message); return data as AgentRun[]; } });
  const list = runs.data ?? [];
  const made = list.filter((r) => inMarketing(r.agent) && r.status === "ready").flatMap((r) => r.result?.drafts.map((d) => d.title) ?? []).slice(0, 12);
  const brief = (k: AgentKey) => agentBrief(k, view, made);
  const working = (k: AgentKey) => !!busy[k] || list.some((r) => r.agent === k && r.status === "working" && Date.now() - Date.parse(r.created_at) < 180_000);
  const ask = async (agent: AgentKey, text: string) => {
    const words = text.trim();
    if (!words || working(agent)) return;
    setBusy((b) => ({ ...b, [agent]: words })); setProblems((p) => ({ ...p, [agent]: undefined }));
    let text2 = "";
    try {
      const { data, error } = await supabase.functions.invoke("founder-agent", { body: { agent, ask: words, brief: brief(agent) } });
      text2 = error ? "Your team couldn’t be reached. Check your connection and try again." : data?.error ?? "";
    } catch { text2 = "Your team couldn’t be reached. Check your connection and try again."; }
    if (text2) setProblems((p) => ({ ...p, [agent]: { ask: words, text: text2 } }));
    await qc.invalidateQueries({ queryKey: key });
    setBusy((b) => ({ ...b, [agent]: undefined }));
  };
  const mark = async (id: string, o: Partial<Pick<AgentRun, "taken" | "seen_at">> & { removed_at?: string | null }) => {
    qc.setQueryData<AgentRun[]>(key, (l) => (o.removed_at ? l?.filter((r) => r.id !== id) : l?.map((r) => (r.id === id ? { ...r, ...o } : r))));
    const { error } = await db.from("founder_agent_runs").update(o).eq("id", id);
    if (error) toast.error("That didn’t save", { description: error.message });
    if (error || o.removed_at === null) await qc.invalidateQueries({ queryKey: key });
  };
  /** Turns suggested tasks into real ones. Each can be added once. */
  const take = async (run: AgentRun, picks: number[]) => {
    const fresh = picks.filter((i) => !run.taken.includes(i)).map((i) => ({ i, r: taskRow(run.result!.tasks[i] as AgentTask, f.side, f.data.events) }));
    let taken = run.taken;
    try {
      // One table at a time, noted straight after, so a failed second save never adds the first ones twice.
      for (const table of ["mine", "shared"] as const) {
        const part = fresh.filter((x) => x.r.table === table);
        if (!part.length) continue;
        await (table === "mine" ? f.act.addMine(part.map((x) => x.r.row as Partial<PrivateItem>)) : f.act.addShared(part.map((x) => x.r.row as Partial<SharedItem>)));
        taken = [...taken, ...part.map((x) => x.i)];
        await mark(run.id, { taken });
      }
      if (fresh.length) toast(fresh.length === 1 ? "Added" : `${fresh.length} tasks added`);
    } catch { /* shown by save */ }
  };
  return { view, club, waiting, brief, runs: list, loading: runs.isLoading, off: runs.isError, paused: !!f.data.settings?.paused, ask, working, busy, problems, mark, take, ready: list.filter((r) => r.status === "ready" && !r.seen_at) };
}
export type Team = ReturnType<typeof useTeam>;
