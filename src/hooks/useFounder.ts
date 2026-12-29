import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { founderDb, viewingAsAssistant } from "@/lib/founderClient";
import { useFounderStatus, type Level, type Module } from "@/hooks/useFounderStatus";
import {
  addDays, detroitParts, toMinutes, toTime, starterSteps, plural, dayWord, notAddedYet,
  type Action, type Busy, type ClubEvent, type FounderData, type FounderSettings, type NewBrandItem, type PayrollRecord, type PrivateItem, type SharedItem, type Side,
} from "@/lib/founder";
import type { ScheduleRow } from "@/lib/founderOffice";

const db = founderDb;
const read = async <T,>(q: PromiseLike<{ data: any; error: any }>): Promise<T> => { const { data, error } = await q; if (error) throw new Error(error.message); return data as T; };

export { useFounderStatus, type FounderStatus } from "@/hooks/useFounderStatus";

/** The club's day and minute, refreshed each minute so "late" and "today" stay true on a page left open. */
export function useDetroitNow() {
  const [now, setNow] = useState(() => detroitParts(new Date().toISOString()));
  useEffect(() => { const t = setInterval(() => setNow(detroitParts(new Date().toISOString())), 60_000); return () => clearInterval(t); }, []);
  return now;
}

const CLASS_COLUMNS = "id,session_date,start_time,end_time,current_enrollment,max_capacity,class_type:class_types(name),instructor:instructors(first_name)";
export type ClubClass = { id: string; date: string; start: number; end: number; name: string; teacher: string | null; booked: number; spots: number };
export function useClubClasses(from: string, to: string) {
  return useQuery({
    queryKey: ["founder", "classes", from, to], staleTime: 60_000, refetchOnWindowFocus: true,
    queryFn: async (): Promise<ClubClass[]> =>
      (await read<any[]>(db.from("class_sessions").select(CLASS_COLUMNS).gte("session_date", from).lte("session_date", to).eq("is_cancelled", false).eq("is_hidden", false).order("session_date").order("start_time")))
        .map((c) => ({ id: c.id, date: c.session_date, start: toMinutes(c.start_time)!, end: toMinutes(c.end_time)!, name: c.class_type?.name ?? "Class", teacher: c.instructor?.first_name ?? null, booked: c.current_enrollment, spots: c.max_capacity })),
  });
}

export function useFounder(side: Side) {
  const qc = useQueryClient(), now = useDetroitNow(), owner = side === "owner", today = now.date;
  const to = addDays(today, 90), can = useFounderStatus().data?.can;
  /** What the owner opened to the assistant. This only tidies the page; the database refuses the rest by itself. */
  const may = (m: Module, level: Level = "work") => owner || !can || can[m] === "work" || (level === "view" && can[m] === "view");
  const mine = useQuery({ queryKey: ["founder", "mine"], enabled: owner, queryFn: () => read<PrivateItem[]>(db.from("founder_private_items").select("*").is("removed_at", null).order("sort_order").order("created_at").limit(1000)) });
  const shared = useQuery({ queryKey: ["founder", "shared"], queryFn: () => read<SharedItem[]>(db.from("founder_shared_items").select("*").is("removed_at", null).or(`done_at.is.null,done_at.gte.${addDays(today, -60)}`).order("created_at").limit(1000)) });
  const settings = useQuery({ queryKey: ["founder", "settings"], enabled: owner, queryFn: () => read<FounderSettings>(db.from("founder_settings").select("*").single()) });
  const payroll = useQuery({ queryKey: ["founder", "payroll", today], enabled: owner, queryFn: () => read<PayrollRecord[]>(db.from("payroll_periods").select("start_date,end_date,status,sent_at").gte("end_date", addDays(today, -60))) });
  const club = useQuery({
    queryKey: ["founder", "events", today, side], staleTime: 60_000, refetchOnWindowFocus: true,
    queryFn: async (): Promise<ClubEvent[]> => {
      if (!owner) {
        const d = await read<{ events: any[]; private: any[] }>(db.rpc("founder_club_days", { p_from: addDays(today, -2), p_to: to }));
        return [
          ...d.events.map((e): ClubEvent => { const p = detroitParts(e.starts_at); return { key: `event:${e.id}`, title: e.title, date: p.date, start: p.minutes, minutes: e.minutes ?? 90, place: e.venue, source: "club", link: null }; }),
          ...d.private.map((e): ClubEvent => ({ key: `private:${e.id}`, title: "Private event", date: e.day, start: toMinutes(e.start), minutes: 120, place: null, source: "private", link: null })),
        ];
      }
      const [ev, pv] = await Promise.all([
        read<any[]>(db.from("events").select("id,slug,title,starts_at,duration_minutes,venue,status,capacity,round_key,rsvp_closes_at").gte("starts_at", `${addDays(today, -2)}T00:00:00Z`).lte("starts_at", `${to}T00:00:00Z`).order("starts_at")),
        // Private events stay hidden for logins that cannot read them; that must not hide the rest.
        read<any[]>(db.from("private_events").select("id,title,event_date,start_time,stage,guest_count").gte("event_date", addDays(today, -2)).lte("event_date", to)).catch(() => []),
      ]);
      const gone = /draft|cancel|archiv|lost|declin/i;
      return [
        ...ev.filter((e) => !gone.test(e.status)).map((e) => { const p = detroitParts(e.starts_at); return { key: `event:${e.id}`, title: e.title, date: p.date, start: p.minutes, minutes: e.duration_minutes ?? 90, place: e.venue, source: "club" as const, link: e.round_key ? `/events-portal/society?round=${e.round_key}` : `/events-portal/events/${e.slug}`, round: e.round_key, places: e.capacity || null, replyBy: e.rsvp_closes_at ? detroitParts(e.rsvp_closes_at).date : null }; }),
        ...pv.filter((e) => !gone.test(e.stage)).map((e) => ({ key: `private:${e.id}`, title: owner ? e.title : "Private event", date: e.event_date, start: toMinutes(e.start_time), minutes: 120, place: null, source: "private" as const, link: owner ? "/admin/private-events" : null, guests: e.guest_count })),
      ];
    },
  });
  const last = useQuery({ queryKey: ["founder", "last-class"], enabled: owner, queryFn: async () => (await read<any[]>(db.from("class_sessions").select("session_date").eq("is_cancelled", false).eq("is_hidden", false).order("session_date", { ascending: false }).limit(1)))[0]?.session_date ?? null });
  // The owner's own classes and clients, so a suggested time never lands on one.
  const booked = useQuery({ queryKey: ["founder", "schedule", today, addDays(today, 14)], enabled: owner, staleTime: 60_000, retry: 1, queryFn: () => read<ScheduleRow[]>(db.rpc("founder_my_schedule", { p_from: today, p_to: addDays(today, 14) })) });

  useEffect(() => {
    const refresh = (k: string) => () => { qc.invalidateQueries({ queryKey: ["founder", k] }); };
    let joined = false;
    const ch = supabase.channel(`founder-${side}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "founder_shared_items" }, refresh("shared"));
    if (owner) ch.on("postgres_changes", { event: "*", schema: "public", table: "founder_private_items" }, refresh("mine"));
    ch.subscribe((s) => { if (s === "SUBSCRIBED") { if (joined) { refresh("shared")(); refresh("mine")(); } joined = true; } });
    return () => { supabase.removeChannel(ch); };
  }, [qc, side, owner]);

  const data = useMemo<FounderData>(() => {
    const s = shared.data ?? [], m = mine.data ?? [];
    const own: ClubEvent[] = s.filter((x) => x.kind === "event" && !x.event_key && x.item_date && x.item_date >= addDays(today, -2)).map((x) => ({ key: `own:${x.id}`, title: x.title, date: x.item_date!, start: toMinutes(x.start_time), minutes: x.minutes ?? 90, place: x.note, source: "own", link: null }));
    const events = [...(club.data ?? []), ...own].sort((a, b) => a.date.localeCompare(b.date) || (a.start ?? 0) - (b.start ?? 0));
    const timed = (x: PrivateItem | SharedItem): Busy[] => (x.item_date && x.start_time && !x.done_at ? [{ date: x.item_date, start: toMinutes(x.start_time)!, minutes: x.minutes ?? 30 }] : []);
    const busy = [...m.filter((x) => x.kind === "task").flatMap(timed), ...s.filter((x) => x.kind === "task" && x.assigned === "owner").flatMap(timed),
      ...events.flatMap((e) => (e.start != null ? [{ date: e.date, start: e.start, minutes: e.minutes }] : [])),
      ...(booked.data ?? []).map((x) => ({ date: x.day, start: x.start_min, minutes: x.end_min - x.start_min }))];
    return { now, mine: m, shared: s, events, settings: settings.data ?? null, payroll: payroll.data ?? null, classesThrough: last.data ?? null, busy };
  }, [now, today, mine.data, shared.data, club.data, settings.data, payroll.data, last.data, booked.data]);

  /* Saving: show the change at once, then trust the database; put it back if the save fails. */
  const save = useMutation({
    mutationFn: ({ run }: { run: () => Promise<unknown>; key?: string; patch?: (l: any[]) => any[] }) => { if (viewingAsAssistant) throw new Error("You are looking at your assistant’s page. Nothing was changed."); return run(); },
    onMutate: async ({ key, patch }) => {
      if (!key || !patch || viewingAsAssistant) return;
      await qc.cancelQueries({ queryKey: ["founder", key] });
      const before = qc.getQueryData<any[]>(["founder", key]);
      if (before) qc.setQueryData(["founder", key], patch(before));
      return { before, key };
    },
    onError: (e: Error, _v, c) => { if (c?.before) qc.setQueryData(["founder", c.key], c.before); toast.error("That didn’t save", { description: e.message }); },
    onSettled: () => { qc.invalidateQueries({ queryKey: ["founder"], predicate: (q) => ["mine", "shared", "settings", "status", "seen"].includes(q.queryKey[1] as string) }); },
  });
  const change = (table: "mine" | "shared", ids: string[], o: Record<string, unknown>) => {
    if (!ids.length) return Promise.resolve();
    const name = table === "mine" ? "founder_private_items" : "founder_shared_items";
    return save.mutateAsync({ key: table, patch: (l) => ("removed_at" in o && o.removed_at ? l.filter((x) => !ids.includes(x.id)) : l.map((x) => (ids.includes(x.id) ? { ...x, ...o } : x))),
      run: async () => { const r = await read<any[]>(db.from(name).update(o).in("id", ids).select("id")); if (r.length !== ids.length) throw new Error("Someone changed this first. Check the latest version."); } });
  };
  const quiet = (p: Promise<unknown>) => { p.catch(() => undefined); };
  const undo = (text: string, back: () => Promise<unknown>) => toast(text, { action: { label: "Undo", onClick: () => quiet(back()) } });
  const pick = (x: any, keys: string[]) => Object.fromEntries(keys.map((k) => [k, x[k] ?? null]));

  const act = {
    /** Repeats share a series, so one privacy choice can cover them all. */
    addMine: (rows: Partial<PrivateItem>[], series?: object) => save.mutateAsync({ run: async () => {
      const series_id = series ? crypto.randomUUID() : null;
      if (series) await read(db.from("founder_series").insert({ id: series_id, ...series }));
      const r = await read(db.from("founder_private_items").insert(series ? rows.map((x) => ({ ...x, series_id })) : rows));
      if (series) void qc.invalidateQueries({ queryKey: ["founder", "privacy"] });
      return r;
    } }),
    setSeries: (id: string, o: object) => save.mutateAsync({ run: async () => { const r = await read(db.from("founder_series").update(o).eq("id", id).select("id").single()); void qc.invalidateQueries({ queryKey: ["founder", "privacy"] }); return r; } }),
    addShared: (rows: Partial<SharedItem>[]) => save.mutateAsync({ run: () => read(db.from("founder_shared_items").insert(rows)) }),
    change,
    changeWithUndo: async (table: "mine" | "shared", x: PrivateItem | SharedItem, o: Record<string, unknown>, text: string) => {
      const before = pick(x, Object.keys(o));
      try { await change(table, [x.id], o); undo(text, () => change(table, [x.id], before)); } catch { /* shown by save */ }
    },
    remove: async (table: "mine" | "shared", x: { id: string }) => {
      try { await change(table, [x.id], { removed_at: new Date().toISOString() }); undo("Removed", () => change(table, [x.id], { removed_at: null })); } catch { /* shown by save */ }
    },
    handOff: (id: string, o: { title: string; note: string; date: string | null; urgent: boolean }) => save.mutateAsync({ run: () => read(db.rpc("founder_hand_off", { p_item: id, p_title: o.title, p_note: o.note, p_date: o.date, p_urgent: o.urgent })) }),
    /** Half-written thoughts, kept quietly. This device already has them, so a miss here is never shown. */
    keepDraft: async (words: string) => { await db.from("founder_settings").update({ thought_draft: words || null }).eq("singleton", true); },
    setSettings: (o: Partial<FounderSettings>) => save.mutateAsync({ run: () => read(db.from("founder_settings").update(o).eq("singleton", true).select("singleton").single()) }),
    startList: async (e: ClubEvent) => {
      try { await save.mutateAsync({ run: () => read(db.from("founder_shared_items").upsert(starterSteps(e, today), { onConflict: "event_key,template_key", ignoreDuplicates: true })) }); toast(`The list for ${e.title} is ready for you both`); } catch { /* shown by save */ }
    },
    addBrand: async (plan: NewBrandItem[]) => { const rows = notAddedYet(plan, data.mine); if (rows.length) await act.addMine(rows as Partial<PrivateItem>[]); return rows.length; },
  };

  /** Carries out the button on a suggestion. Opening pages is left to the caller. */
  const run = async (a: Action) => {
    const old = (ids: string[]) => data.mine.filter((x) => ids.includes(x.id));
    try {
      if (a.do === "moveSlipped") {
        const was = old(a.ids);
        await change("mine", a.ids, { item_date: a.date, start_time: null });
        undo(`Moved to ${dayWord(a.date, today)}`, () => Promise.all(was.map((x) => change("mine", [x.id], pick(x, ["item_date", "start_time"])))));
      } else if (a.do === "sitting" || a.do === "film") {
        const film = a.do === "film", titles = film ? a.titles : old(a.ids).map((x) => x.title), was = old(a.ids), id = crypto.randomUUID();
        await act.addMine([{ id, title: film ? `Film ${plural(titles.length, "video")}` : a.title, note: titles.map((t) => `- ${t}`).join("\n"), item_date: a.date, start_time: toTime(a.start), minutes: a.minutes }]);
        await change("mine", a.ids, film ? { stage: "picked" } : { item_date: a.date });
        undo(`On your calendar ${dayWord(a.date, today)}`, async () => { await change("mine", [id], { removed_at: new Date().toISOString() }); await Promise.all(was.map((x) => change("mine", [x.id], pick(x, [film ? "stage" : "item_date"])))); });
      } else if (a.do === "rayDates") {
        await Promise.all(a.dates.map((x) => change("shared", [x.id], { item_date: x.date })));
        undo("Your assistant can see the dates now", () => change("shared", a.dates.map((x) => x.id), { item_date: null }));
      } else if (a.do === "startList") await act.startList(a.event);
      else if (a.do === "finish") { await change("mine", [a.id], { done_at: new Date().toISOString() }); undo("Done", () => change("mine", [a.id], { done_at: null })); }
    } catch { /* shown by save */ }
  };

  const needed = owner ? [mine, shared, settings] : [shared];
  return { side, owner, may, today, data, act, run, quiet, loading: needed.some((q) => q.isLoading) || club.isLoading, error: needed.find((q) => q.error)?.error ?? null, clubError: club.error, retry: () => qc.invalidateQueries({ queryKey: ["founder"] }) };
}
export type Founder = ReturnType<typeof useFounder>;
