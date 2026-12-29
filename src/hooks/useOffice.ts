import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { founderDb, viewingAsAssistant } from "@/lib/founderClient";
import type { Founder } from "@/hooks/useFounder";
import { addDays, toTime, type SharedItem } from "@/lib/founder";
import { asTask, entries, keepSafe, rulesFrom, sortThought, type Figures, type FounderCase, type NewPart, type Part, type Plan, type PlanPiece, type ScheduleRow } from "@/lib/founderOffice";

const db = founderDb;
const read = async <T,>(q: PromiseLike<{ data: any; error: any }>): Promise<T> => { const { data, error } = await q; if (error) throw new Error(error.message); return data as T; };
const failed = (e: unknown, what = "That didn’t save") => { toast.error(what, { description: (e as Error).message }); };

/** The owner's own classes, clients, bookings and shifts from the club's records. A null answer means it didn't load, never "nothing booked". */
export function useSchedule(f: Founder, from: string, to: string) {
  const q = useQuery({ queryKey: ["founder", "schedule", from, to], enabled: f.owner, staleTime: 60_000, refetchOnWindowFocus: true, refetchInterval: 5 * 60_000, retry: 1, queryFn: () => read<ScheduleRow[]>(db.rpc("founder_my_schedule", { p_from: from, p_to: to })) });
  const list = useMemo(() => entries(q.data ?? [], f.data.mine, f.data.shared, f.data.events).filter((e) => e.day >= from && e.day <= to), [q.data, f.data.mine, f.data.shared, f.data.events, from, to]);
  return { list, rules: rulesFrom(f.data.settings), loading: q.isLoading, problem: q.error as Error | null, retry: () => void q.refetch() };
}
export function useTeachers(on: boolean) {
  return useQuery({ queryKey: ["founder", "teachers"], enabled: on, staleTime: 10 * 60_000, retry: 1, queryFn: () => read<{ id: string; name: string; linked: boolean }[]>(db.rpc("founder_teacher_options")) });
}
export function useFigures(f: Founder) {
  return useQuery({ queryKey: ["founder", "figures", f.today], enabled: f.owner, staleTime: 10 * 60_000, retry: 1, queryFn: () => read<Figures>(db.rpc("founder_figures", { p_days: 28 })) });
}

/* ------------------------------------------------------------ what the office found */
export type Approval = { id: string; case_id: string; version: number; decision: "yes" | "no" | "later" | "handed"; words: string; changed: boolean; reason: string | null; made_item: string | null; decided_at: string };
/** Cases the checks raised. The checks are plain sums over the club's records: no AI and no cost. They run when the page opens, at most every two hours, or when asked. */
export function useCases(f: Founder) {
  const qc = useQueryClient(), [checking, setChecking] = useState(false), tried = useRef(false);
  const q = useQuery({ queryKey: ["founder", "cases"], enabled: f.owner, staleTime: 60_000, refetchOnWindowFocus: true, retry: 1, queryFn: () => read<FounderCase[]>(db.from("founder_cases").select("*").order("rank", { ascending: false }).order("updated_at", { ascending: false }).limit(300)) });
  const log = useQuery({ queryKey: ["founder", "last-check"], enabled: f.owner, staleTime: 60_000, retry: 1, queryFn: async () => (await read<{ at: string }[]>(db.from("founder_log").select("at").eq("about", "checks").order("at", { ascending: false }).limit(1)))[0]?.at ?? null });
  const approvals = useQuery({ queryKey: ["founder", "approvals"], enabled: f.owner, staleTime: 60_000, retry: 1, queryFn: () => read<Approval[]>(db.from("founder_approvals").select("*").order("decided_at", { ascending: false }).limit(200)) });
  const refresh = useCallback(() => Promise.all(["cases", "last-check", "approvals", "shared"].map((k) => qc.invalidateQueries({ queryKey: ["founder", k] }))), [qc]);
  const check = useCallback(async (loud = false) => {
    setChecking(true);
    try { const r = await read<{ found?: number; open?: number; paused?: boolean }>(db.rpc("founder_run_checks")); await refresh(); if (loud) toast(r.paused ? "Checks are paused in Agents" : r.found ? `Found ${r.found} new` : "Checked. Nothing new."); }
    catch (e) { if (loud) failed(e, "The checks didn’t run"); }
    setChecking(false);
  }, [refresh]);
  const stale = log.isSuccess && (!log.data || Date.now() - Date.parse(log.data) > 2 * 3600_000), paused = !!f.data.settings?.paused;
  useEffect(() => { if (!f.owner || !stale || paused || tried.current) return; tried.current = true; void check(); }, [f.owner, stale, paused, check]);
  const answer = async (c: FounderCase, decision: "yes" | "no" | "later", words: string, o: { reason?: string; until?: string } = {}) => {
    try {
      await read(db.rpc("founder_answer", { p_case: c.id, p_version: c.version, p_decision: decision, p_words: words, p_reason: o.reason ?? null, p_until: o.until ?? null }));
      toast(decision === "yes" ? (c.on_yes.do === "message" ? "Sent to your assistant" : "Your assistant has it") : decision === "later" ? "It will come back that day" : "Closed. It won’t be asked again");
      await refresh(); return true;
    } catch (e) { failed(e, "That didn’t go through"); await refresh(); return false; }
  };
  const all = q.data ?? [];
  return { all, open: all.filter((c) => c.state === "ready"), following: all.filter((c) => ["approved", "following"].includes(c.state)), settled: all.filter((c) => ["verified", "declined", "gone"].includes(c.state)), later: all.filter((c) => c.state === "later"), approvals: approvals.data ?? [], lastCheck: log.data ?? null, checking, check, answer, loading: q.isLoading, error: q.error as Error | null, retry: () => void refresh() };
}
export type Cases = ReturnType<typeof useCases>;

/* ------------------------------------------------------------ thoughts */
const DRAFT = "founder-thought-draft";
export const localDraft = { read: () => { try { return localStorage.getItem(DRAFT) ?? ""; } catch { return ""; } }, write: (t: string) => { try { if (t) localStorage.setItem(DRAFT, t); else localStorage.removeItem(DRAFT); } catch { /* the saved copy on the site still holds it */ } } };
export function useThoughts(f: Founder) {
  const qc = useQueryClient(), key = ["founder", "thoughts"], [sorting, setSorting] = useState<string | null>(null);
  const q = useQuery({ queryKey: key, enabled: f.owner, staleTime: 60_000, refetchOnWindowFocus: true, retry: 1, queryFn: async () => {
    const [thoughts, parts] = await Promise.all([read<{ id: string; words: string; spoken: boolean; created_at: string }[]>(db.from("founder_thoughts").select("*").order("created_at", { ascending: false }).limit(200)), read<Part[]>(db.from("founder_thought_parts").select("*").order("created_at", { ascending: false }).order("sort_order").limit(800))]);
    return { thoughts, parts };
  } });
  const refresh = () => qc.invalidateQueries({ queryKey: key }), parts = q.data?.parts ?? [];
  const addParts = (thought: string, l: NewPart[], from = 0) => read(db.from("founder_thought_parts").insert(l.map((p, i) => ({ ...p, words: p.words.slice(0, 4000), thought_id: thought, sort_order: from + i }))));
  /** The original is saved first, on its own, so nothing said is ever lost to a sorting problem. */
  const capture = async (words: string, spoken: boolean): Promise<boolean> => {
    const id = crypto.randomUUID();
    try { await read(db.from("founder_thoughts").insert({ id, words: words.trim(), spoken })); } catch (e) { failed(e, "That didn’t save. Your words are still in the box."); return false; }
    try { const l = sortThought(words, f.today); await addParts(id, l.length ? l : [{ words: words.trim(), goes_to: "private", agent: null, pile: "decide", item_date: null, day_words: null, hold: false, why: "Kept exactly as you said it." }]); } catch (e) { failed(e, "Saved, but not sorted yet"); }
    await refresh(); return true;
  };
  const change = async (ids: string[], o: Partial<Part>) => {
    const before = qc.getQueryData<typeof q.data>(key);
    if (before) qc.setQueryData(key, { ...before, parts: before.parts.map((p) => (ids.includes(p.id) ? { ...p, ...o } : p)) });
    try { const r = await read<any[]>(db.from("founder_thought_parts").update(o).in("id", ids).select("id")); if (r.length !== ids.length) throw new Error("Some of these changed first. Check the latest version."); await refresh(); return true; }
    catch (e) { qc.setQueryData(key, before); failed(e); return false; }
  };
  /** Marks the thought as placed before the real thing is made, so a second press can't make it twice. Put back if making it fails. */
  const place = async (p: Part, table: "mine" | "shared" | "run" | "campaign", make: (id: string) => Promise<unknown>, said: string) => {
    const id = crypto.randomUUID();
    try {
      const r = await read<any[]>(db.from("founder_thought_parts").update({ state: "routed", routed_table: table, routed_id: id }).eq("id", p.id).eq("state", "open").select("id"));
      if (!r.length) { await refresh(); toast("This one was already placed"); return null; }
    } catch (e) { failed(e); return null; }
    try { await make(id); toast(said); await refresh(); return id; }
    catch (e) { await db.from("founder_thought_parts").update({ state: "open", routed_table: null, routed_id: null }).eq("id", p.id); failed(e); await refresh(); return null; }
  };
  const toMe = (p: Part, o: { title: string; date: string | null; start: number | null; minutes: number; life: string }) => place(p, "mine", (id) => f.act.addMine([{ id, title: o.title.slice(0, 300), note: p.words === o.title ? null : p.words, item_date: o.date, start_time: o.start != null ? toTime(o.start) : null, minutes: o.start != null ? o.minutes : null, life: o.life as any }]), o.date ? "On your calendar" : "On your list");
  const toAssistant = (p: Part, o: { title: string; note: string; date: string | null; urgent: boolean; needs_review: boolean; access: "own" | "reply" | "time" }) => place(p, "shared", (id) => f.act.addShared([{ id, title: o.title.slice(0, 300), note: o.note.trim() || null, item_date: o.date, urgent: o.urgent, needs_review: o.needs_review, access: o.access, assigned: "assistant" }]), "Your assistant has it");
  const toCampaign = (p: Part, brand: "club" | "durant") => place(p, "campaign", (id) => read(db.from("campaign_plans").insert({ id, brand, name: asTask(p.words).slice(0, 80), brief: p.words })).then(() => qc.invalidateQueries({ queryKey: ["founder", "campaigns"] })), "Started as a campaign");
  const combine = async (l: Part[]) => {
    const [a, ...rest] = [...l].sort((x, y) => x.created_at.localeCompare(y.created_at) || x.sort_order - y.sort_order);
    const words = [a, ...rest].map((p) => p.words.replace(/[.\s]+$/, "")).join(". ");
    if (words.length > 3900) return void toast.error("Together these are too long to keep as one");
    if (await change([a.id], { words })) await change(rest.map((p) => p.id), { state: "archived" });
  };
  const separate = async (p: Part, l: string[]) => { try { await addParts(p.thought_id, l.map((words) => { const same = p.goes_to === "private" && p.pile === "personal"; const s = sortThought(words, f.today)[0]; return { ...(s ?? p), words, ...(same ? { goes_to: "private" as const, pile: "personal" as const, agent: null } : {}) } as NewPart; }).map(({ words, goes_to, agent, pile, item_date, day_words, hold, why }) => ({ words, goes_to, agent, pile, item_date, day_words, hold, why })), p.sort_order + 1); await change([p.id], { state: "archived" }); } catch (e) { failed(e); } };
  /** Asks the AI to read one original again. It uses one AI job, only when pressed. Pieces already placed are left alone. */
  const sortAgain = async (thought: { id: string; words: string }) => {
    setSorting(thought.id);
    try {
      const { data, error } = await supabase.functions.invoke("founder-agent", { body: { mode: "sort", agent: "chief", thought: thought.id } });
      if (error) throw new Error("The AI couldn’t be reached. Your first sorting is still here.");
      if (data?.error) throw new Error(data.error);
      const fresh = ((data.parts ?? []) as NewPart[]).map((p) => keepSafe(p, f.today)), old = parts.filter((p) => p.thought_id === thought.id && p.state === "open"), kept = parts.filter((p) => p.thought_id === thought.id && p.state === "routed");
      if (!fresh.length) throw new Error("Nothing clearer came back. Your first sorting is still here.");
      await addParts(thought.id, fresh.filter((n) => !kept.some((k) => k.words.trim().toLowerCase() === n.words.trim().toLowerCase())), 100);
      if (old.length) await change(old.map((p) => p.id), { state: "archived" });
      await refresh(); toast("Sorted again");
    } catch (e) { failed(e, "That didn’t sort"); }
    setSorting(null);
  };
  return { thoughts: q.data?.thoughts ?? [], parts, open: parts.filter((p) => p.state === "open"), loading: q.isLoading, error: q.error as Error | null, retry: refresh, capture, change, toMe, toAssistant, toCampaign, place, combine, separate, sortAgain, sorting };
}
export type Thoughts = ReturnType<typeof useThoughts>;

/* ------------------------------------------------------------ conversation and files on shared work */
export type Message = { id: string; item_id: string; side: "owner" | "assistant"; words: string; seen_at: string | null; created_at: string };
export type SharedFile = { id: string; item_id: string; side: "owner" | "assistant"; name: string; path: string; bytes: number; created_at: string };
export function useThreads(f: Founder) {
  const qc = useQueryClient(), key = ["founder", "messages", f.side];
  const q = useQuery({ queryKey: key, staleTime: 60_000, refetchOnWindowFocus: true, retry: 1, queryFn: () => read<Message[]>(db.from("founder_shared_messages").select("*").order("created_at", { ascending: false }).limit(500)) });
  const files = useQuery({ queryKey: ["founder", "files", f.side], staleTime: 60_000, retry: 1, queryFn: () => read<SharedFile[]>(db.from("founder_shared_files").select("*").order("created_at", { ascending: false }).limit(500)) });
  const again = useCallback(() => { void qc.invalidateQueries({ queryKey: ["founder", "messages"] }); void qc.invalidateQueries({ queryKey: ["founder", "files"] }); }, [qc]);
  useEffect(() => { const ch = supabase.channel(`founder-talk-${Math.random().toString(36).slice(2)}`).on("postgres_changes", { event: "*", schema: "public", table: "founder_shared_messages" }, again); ch.subscribe(); return () => { supabase.removeChannel(ch); }; }, [again]);
  const messages = q.data ?? [];
  const looking = () => { if (viewingAsAssistant) toast.error("You are looking at your assistant’s page", { description: "Nothing was changed." }); return viewingAsAssistant; };
  const say = async (item: string, words: string) => { if (looking()) return false; try { await read(db.from("founder_shared_messages").insert({ item_id: item, words: words.trim() })); again(); return true; } catch (e) { failed(e, "That didn’t send"); return false; } };
  const saw = async (item: string) => { if (viewingAsAssistant) return; const l = messages.filter((m) => m.item_id === item && m.side !== f.side && !m.seen_at).map((m) => m.id); if (!l.length) return; await db.from("founder_shared_messages").update({ seen_at: new Date().toISOString() }).in("id", l); again(); };
  const attach = async (item: string, file: File) => {
    if (looking()) return false;
    if (file.size > 20 * 1024 * 1024) { toast.error("Files can be up to 20 MB"); return false; }
    const path = `${item}/${crypto.randomUUID()}-${file.name.replace(/[^\w.-]+/g, "_").slice(-80)}`;
    try {
      const up = await supabase.storage.from("founder-shared").upload(path, file, { contentType: file.type || "application/octet-stream" });
      if (up.error) throw up.error;
      await read(db.from("founder_shared_files").insert({ item_id: item, name: file.name.slice(0, 200), path, bytes: Math.max(1, file.size) })); again(); return true;
    } catch (e) { failed(e, "That file didn’t upload"); return false; }
  };
  const openFile = async (x: SharedFile) => { const { data, error } = await supabase.storage.from("founder-shared").createSignedUrl(x.path, 300, { download: x.name }); if (error || !data) return failed(error ?? new Error("Try again"), "That file didn’t open"); window.location.assign(data.signedUrl); };
  return { messages, files: files.data ?? [], of: (item: string) => messages.filter((m) => m.item_id === item).reverse(), unseen: (item?: string) => messages.filter((m) => m.side !== f.side && !m.seen_at && (!item || m.item_id === item)).length, say, saw, attach, openFile, error: q.error as Error | null, loading: q.isLoading };
}
export type Threads = ReturnType<typeof useThreads>;
/** What happened to one shared item, from the record only the database writes. */
export function useHistory(f: Founder, item: string) {
  return useQuery({ queryKey: ["founder", "history", item], enabled: f.owner, staleTime: 10_000, retry: 1, queryFn: () => read<{ at: string; side: string | null; what: string }[]>(db.from("founder_log").select("at,side,what").eq("about", "shared").eq("about_id", item).order("at", { ascending: false }).limit(50)) });
}

/* ------------------------------------------------------------ what the agents were taught */
export type Memory = { id: string; scope: string; rule: string; came_from: string | null; active: boolean; created_at: string };
export function useMemory(f: Founder) {
  const qc = useQueryClient(), q = useQuery({ queryKey: ["founder", "memory"], enabled: f.owner, staleTime: 5 * 60_000, retry: 1, queryFn: () => read<Memory[]>(db.from("founder_memory").select("*").eq("active", true).order("created_at", { ascending: false }).limit(200)) });
  const go = async (p: PromiseLike<any>, said: string) => { try { await read(p); toast(said); } catch (e) { failed(e); } await qc.invalidateQueries({ queryKey: ["founder", "memory"] }); };
  return { list: q.data ?? [], teach: (scope: string, rule: string, came_from: string | null = null) => go(db.from("founder_memory").insert({ scope, rule: rule.trim().slice(0, 500), came_from }), "They’ll remember that"), forget: (m: Memory) => go(db.from("founder_memory").update({ active: false }).eq("id", m.id), "Forgotten") };
}
export type Taught = ReturnType<typeof useMemory>;

/* ------------------------------------------------------------ campaigns, shared by the club's desk, Storm Durant and the marketing portal later */
export function useCampaigns(f: Founder) {
  const qc = useQueryClient(), key = ["founder", "campaigns"], refresh = () => qc.invalidateQueries({ queryKey: key });
  const q = useQuery({ queryKey: key, staleTime: 60_000, refetchOnWindowFocus: true, retry: 1, queryFn: async () => {
    const [plans, pieces] = await Promise.all([read<Plan[]>(db.from("campaign_plans").select("*").is("archived_at", null).order("created_at", { ascending: false }).limit(200)), read<PlanPiece[]>(db.from("campaign_pieces").select("*").is("removed_at", null).order("day", { nullsFirst: false }).order("created_at").limit(1000))]);
    return { plans, pieces };
  } });
  const act = async <T,>(p: () => Promise<T>, said?: string): Promise<T | null> => { try { const r = await p(); if (said) toast(said); await refresh(); return r; } catch (e) { failed(e); await refresh(); return null; } };
  const savePiece = (p: PlanPiece, o: Partial<PlanPiece>) => act(async () => {
    // Saved only over the version that was opened, so two people writing at once never erase each other.
    const r = await read<PlanPiece[]>(db.from("campaign_pieces").update(o).eq("id", p.id).eq("version", p.version).select("*"));
    if (!r.length) throw new Error("Someone changed these words first. Open the latest version.");
    return r[0];
  });
  return {
    plans: q.data?.plans ?? [], pieces: q.data?.pieces ?? [], loading: q.isLoading, error: q.error as Error | null, retry: refresh, savePiece,
    addPlan: (o: Partial<Plan>) => act(async () => (await read<Plan[]>(db.from("campaign_plans").insert(o).select("*")))[0], "Campaign started"),
    savePlan: (id: string, o: Partial<Plan>) => act(() => read(db.from("campaign_plans").update(o).eq("id", id))),
    addPieces: (l: Partial<PlanPiece>[], said = l.length === 1 ? "Added" : `${l.length} pieces added`) => act(async () => read<PlanPiece[]>(db.from("campaign_pieces").insert(l).select("*")), said),
    toStudio: (p: PlanPiece) => act(() => read<string>(db.rpc("campaign_to_studio", { p_piece: p.id, p_version: p.version })), "It is a draft in Campaign Studio. Nothing has been sent."),
    versions: (id: string) => read<{ version: number; title: string; words: string; picture: string; saved_at: string }[]>(db.from("campaign_piece_versions").select("*").eq("piece_id", id).order("version", { ascending: false }).limit(50)),
  };
}
export type Campaigns = ReturnType<typeof useCampaigns>;

/* ------------------------------------------------------------ speaking instead of typing */
/** The browser turns speech into words. Nothing is recorded or kept here. */
export function useVoice(heard: (t: string) => void) {
  const [on, setOn] = useState(false), rec = useRef<any>(null), cb = useRef(heard), want = useRef(false); cb.current = heard;
  const Made = typeof window === "undefined" ? null : (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
  const stop = useCallback(() => { want.current = false; rec.current?.stop(); setOn(false); }, []);
  const start = () => {
    if (!Made) return;
    const r = new Made(); r.continuous = true; r.interimResults = false; r.lang = "en-US";
    r.onresult = (e: any) => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) cb.current(e.results[i][0].transcript.trim()); };
    r.onerror = (e: any) => { if (["no-speech", "aborted"].includes(e.error)) return; want.current = false; setOn(false); toast.error(e.error === "not-allowed" ? "The microphone is turned off for this site in your browser" : "The microphone stopped. What you said so far is in the box."); };
    // Browsers stop listening after a pause; carry on until the owner stops it.
    r.onend = () => { if (want.current) try { r.start(); } catch { setOn(false); } else setOn(false); };
    rec.current = r; want.current = true;
    try { r.start(); setOn(true); } catch { setOn(false); }
  };
  useEffect(() => stop, [stop]);
  return { can: !!Made, on, start, stop };
}
export const twoWeeks = (today: string) => ({ from: addDays(today, -1), to: addDays(today, 14) });
export type { SharedItem };
