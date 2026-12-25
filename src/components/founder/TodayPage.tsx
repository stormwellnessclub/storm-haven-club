import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useClubClasses, type Founder } from "@/hooks/useFounder";
import { useEventNumbers } from "@/hooks/useEventNumbers";
import { useNewSpaRequestCount } from "@/hooks/useSpaServiceRequests";
import { useMembershipInterestCount } from "@/components/admin/MembershipInterestTab";
import { useNewPrivateEventRequestCount } from "@/hooks/usePrivateEvents";
import { useUnresolvedFailedCount } from "@/hooks/useUnresolvedFailedCount";
import { operationsRpc } from "@/hooks/useOperations";
import { clock, dayWord, eventFigures, eventState, isLate, longDay, plural, readQuick, suggestions, toMinutes, toTime, withRay, type Action, type PageKey } from "@/lib/founder";
import { cap, dueText, Section, type Editing } from "./bits";

type Go = (page: PageKey, event?: string) => void;
const skipKey = (day: string) => `founder-later-${day}`;
const readSkips = (day: string): string[] => { try { return JSON.parse(localStorage.getItem(skipKey(day)) ?? "[]"); } catch { return []; } };

export function QuickAdd({ f }: { f: Founder }) {
  const [text, setText] = useState(""), [mine, setMine] = useState(true), [saving, setSaving] = useState(false);
  const got = text.trim() ? readQuick(text, f.today) : null;
  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!got) return;
    const row = { title: got.title, item_date: got.date, start_time: got.start != null ? toTime(got.start) : null, minutes: got.start != null ? 30 : null };
    setSaving(true);
    try { await (f.owner && mine ? f.act.addMine([row]) : f.act.addShared([{ ...row, assigned: f.owner || mine ? "assistant" : "owner" }])); setText(""); } catch { /* the words stay in the box */ }
    setSaving(false);
  };
  return <form className="fd-quick" onSubmit={add}>
    <input aria-label="Add something" placeholder="Get it out of your head: call the florist tomorrow at 3pm" value={text} onChange={(e) => setText(e.target.value)} maxLength={300} />
    <div className="fd-switch" role="group" aria-label="Who is it for"><button type="button" aria-pressed={mine} onClick={() => setMine(true)}>For me</button><button type="button" aria-pressed={!mine} onClick={() => setMine(false)}>{f.owner ? "For assistant" : "For the owner"}</button></div>
    <button className="fd-go" disabled={!got || saving}>Add</button>
    {got?.date && <p className="fd-heard" aria-live="polite">{cap(dayWord(got.date, f.today))}{got.start != null ? ` at ${clock(got.start)}` : ""}: {got.title}</p>}
  </form>;
}

export function DayLine({ f, onEdit, go }: { f: Founder; onEdit: (e: Editing) => void; go: Go }) {
  const { data } = f, classes = useClubClasses(f.today, f.today), now = data.now.minutes, [showClasses, setShow] = useState(false);
  const rows = [
    ...data.events.filter((e) => e.date === f.today).map((e) => ({ k: e.key, at: e.start, end: (e.start ?? 0) + e.minutes, t: e.title, s: e.place ?? "Club event", c: "ev", open: () => go("events", e.key) })),
    ...data.mine.filter((x) => x.kind === "task" && x.item_date === f.today && !x.done_at).map((x) => ({ k: x.id, at: toMinutes(x.start_time), end: (toMinutes(x.start_time) ?? 0) + (x.minutes ?? 30), t: x.title, s: x.start_time ? plural(x.minutes ?? 30, "minute") : "Any time today", c: "me", open: () => onEdit({ table: "mine", item: x }) })),
    ...data.shared.filter((x) => x.kind === "task" && x.assigned === f.side && x.item_date === f.today && !x.done_at).map((x) => ({ k: x.id, at: toMinutes(x.start_time), end: (toMinutes(x.start_time) ?? 0) + (x.minutes ?? 30), t: x.title, s: x.urgent ? "Urgent" : f.owner ? "Shared with your assistant" : "On your list", c: "sh", open: () => onEdit({ table: "shared", item: x }) })),
  ].sort((a, b) => (a.at ?? -1) - (b.at ?? -1));
  const list = classes.data ?? [], left = list.filter((c) => c.end > now);
  return <Section title="Your day" action={<button className="fd-text" onClick={() => go("calendar")}>Open the calendar</button>}>
    <ol className="fd-line">{rows.map((r) => <li key={r.k} data-kind={r.c} data-past={r.at != null && r.end < now || undefined} data-now={r.at != null && r.at <= now && r.end >= now || undefined}>
      <time>{r.at == null ? "Today" : clock(r.at)}</time><button className="fd-open" onClick={r.open}><strong>{r.t}</strong><small>{r.s}</small></button></li>)}</ol>
    {!rows.length && <p>Nothing of yours is booked today.</p>}
    {classes.isError ? <p role="alert">Today’s classes didn’t load. <button className="fd-text" onClick={() => classes.refetch()}>Try again</button></p> : list.length > 0 && <div className="fd-classes"><button aria-expanded={showClasses} onClick={() => setShow(!showClasses)}><strong>{left.length ? `${plural(left.length, "class", "classes")} still to come` : "Today’s classes are finished"}</strong><small>{plural(list.reduce((n, c) => n + c.booked, 0), "person", "people")} booked today</small></button>
      {showClasses && <ul>{list.map((c) => <li key={c.id} data-past={c.end < now || undefined}><time>{clock(c.start)}</time><span>{c.name}{c.teacher ? ` with ${c.teacher}` : ""}</span><b>{c.booked}/{c.spots}</b></li>)}</ul>}</div>}
  </Section>;
}

function ClubCounts() {
  const duties = useQuery({ queryKey: ["founder", "duties", new Date().toDateString()], refetchInterval: 5 * 60_000, retry: false, queryFn: async () => {
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Detroit" });
    const r = await operationsRpc<{ departments: { overdue: number; issues: number }[] }>("operations_report", { p_from: today, p_to: today });
    return r.departments.reduce((n, d) => n + Number(d.overdue), 0);
  } });
  const rows: [number, string, string, string][] = [
    [useUnresolvedFailedCount(), "failed payment", "failed payments", "/admin/payments/failed-history"],
    [useNewSpaRequestCount(), "new spa request", "new spa requests", "/admin/spa-management?tab=requests"],
    [useMembershipInterestCount(), "membership request", "membership requests", "/admin/membership-invitations"],
    [useNewPrivateEventRequestCount(), "private event request", "private event requests", "/admin/private-events"],
    [duties.data ?? 0, "overdue club duty", "overdue club duties", "/admin/operations"],
  ];
  const waiting = rows.filter((r) => r[0] > 0);
  return <Section title="Waiting at the club">{waiting.length ? <div className="fd-counts">{waiting.map(([n, one, many, to]) => <Link key={to} to={to}><b>{n}</b><span>{n === 1 ? one : many}</span></Link>)}</div> : <p>Nothing is waiting for an answer.</p>}</Section>;
}

export function NextEvents({ f, go, n = 3 }: { f: Founder; go: Go; n?: number }) {
  const list = f.data.events.filter((e) => e.date >= f.today).slice(0, n), numbers = useEventNumbers(f).data ?? {};
  return <Section title="Next at the club" action={<button className="fd-text" onClick={() => go("events")}>All events</button>}><div className="fd-next">{list.map((e) => {
    const s = eventState(f.data.shared, e, f.today), hot = s.urgent.length > 0 || (s.late.length > 0 && s.days <= 3);
    const now = numbers[e.key] ? eventFigures(e, numbers[e.key]).slice(0, 2).map((x) => `${x.n} ${x.label}`).join(", ") : "";
    return <button key={e.key} data-hot={hot || undefined} onClick={() => go("events", e.key)}><b>{s.days === 0 ? "Today" : plural(s.days, "day")}</b><span><strong>{e.title}</strong><small>{cap(dayWord(e.date, f.today))}{e.start != null ? ` at ${clock(e.start)}` : ""}. {now && `${now}. `}{s.urgent.length ? plural(s.urgent.length, "urgent step") : s.steps.length ? `${s.done} of ${s.steps.length} steps done` : "No list yet"}</small><i><u style={{ width: s.steps.length ? `${(s.done / s.steps.length) * 100}%` : 0 }} /></i></span></button>;
  })}</div>{!list.length && <p>No club events are coming up.</p>}</Section>;
}

export function TodayPage({ f, go, onEdit, onLink }: { f: Founder; go: Go; onEdit: (e: Editing) => void; onLink: (to: string) => void }) {
  const [skips, setSkips] = useState<string[]>([]), [all, setAll] = useState(false), [busy, setBusy] = useState(""), top = useRef<HTMLHeadingElement>(null);
  useEffect(() => setSkips(readSkips(f.today)), [f.today]);
  const list = suggestions(f.data).filter((s) => !skips.includes(s.key)), h = f.data.now.minutes / 60, ray = withRay(f.data.shared), late = ray.filter((x) => isLate(x, f.today));
  const notes = f.data.shared.filter((x) => x.kind === "note" && x.created_by !== f.side && !x.done_at);
  const skip = (k: string) => { const next = [...skips, k]; setSkips(next); try { localStorage.setItem(skipKey(f.today), JSON.stringify(next)); } catch { /* it simply comes back on reload */ } top.current?.focus(); };
  const act = async (key: string, a: Action) => {
    if (a.do === "open") return go(a.page, a.event);
    if (a.do === "link") return onLink(a.to);
    setBusy(key); await f.run(a); setBusy(""); top.current?.focus();
  };
  return <div className="fd-page">
    <header className="fd-hello"><p>{longDay(f.today)}</p><h1>{h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"}</h1></header>
    <QuickAdd f={f} />
    <div className="fd-two"><div className="fd-stack">
      {notes.map((n) => <article className="fd-note" key={n.id}><h3>A note from your assistant</h3><p>{n.title}</p><button onClick={() => void f.act.changeWithUndo("shared", n, { done_at: new Date().toISOString() }, "Got it")}>Got it</button></article>)}
      <div className="fd-needs"><h2 ref={top} tabIndex={-1}>{list.length ? "What needs you" : "You are caught up"}</h2><p>{list.length ? "Start at the top. The gold button is what I would do." : "Nothing is waiting on you. Anything new shows up here by itself."}</p></div>
      {list.slice(0, all ? undefined : 3).map((s, i) => <article key={s.key} className="fd-do" data-first={i === 0 || undefined}><h3>{s.title}</h3><p>{s.why}</p>{s.list.length > 0 && <ul>{s.list.map((t, j) => <li key={j}>{t}</li>)}</ul>}
        <div className="fd-row">{s.actions.map((a, j) => <button key={a.label} className={j ? "" : "fd-go"} disabled={busy === s.key} onClick={() => void act(s.key, a.action)}>{a.label}</button>)}<button className="fd-text" onClick={() => skip(s.key)}>Not today</button></div></article>)}
      {list.length > 3 && <button className="fd-text fd-start" onClick={() => setAll(!all)}>{all ? "Show only the first three" : `Show ${list.length - 3} more`}</button>}
    </div><div className="fd-stack fd-side">
      <DayLine f={f} onEdit={onEdit} go={go} /><NextEvents f={f} go={go} />
      <Section title="With your assistant" action={<button className="fd-text" onClick={() => go("assistant")}>Open their page</button>}>{ray.length ? <><p>{plural(ray.length, "task")} open{late.length ? `, ${late.length} late` : ""}</p><ul className="fd-plain">{[...ray].sort((a, b) => (a.item_date ?? "9").localeCompare(b.item_date ?? "9")).slice(0, 4).map((x) => <li key={x.id}><button className="fd-open" onClick={() => onEdit({ table: "shared", item: x })}><strong>{x.title}</strong><small>{dueText(x, f.today)}</small></button></li>)}</ul></> : <p>Nothing is open with your assistant.</p>}</Section>
      <ClubCounts />
    </div></div></div>;
}
