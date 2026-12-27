import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import type { Founder } from "@/hooks/useFounder";
import type { Team } from "@/hooks/useFounderAgents";
import type { ReadyWork } from "@/hooks/useFounderWork";
import { clock, daysUntil, dayWord, longDay, plural, readQuick, toTime, withRay, isLate, type Action, type PageKey } from "@/lib/founder";
import { agentName, teamFor, type AgentKey } from "@/lib/founderAgents";
import type { Piece, Work } from "@/lib/founderWork";
import { checkWords } from "../../../supabase/functions/founder-reply/rules";
import { AgentMark } from "./AgentMark";
import { AskBox, Jobs, markState } from "./TeamPage";
import { ClubPulse, ClubToday, WeekBars } from "./ClubToday";
import { NextEvents } from "./TodayPage";
import { cap, Section, type Editing } from "./bits";
import { useEventNumbers } from "@/hooks/useEventNumbers";

type Go = (page: PageKey, event?: string) => void;
type Props = { f: Founder; team: Team; ready: ReadyWork; go: Go; onEdit: (e: Editing) => void; onLink: (to: string) => void; desk: (k: AgentKey) => void; onYes: () => void };
const amount = (w: Work) => (w.type === "do" ? 1 : w.pieces.length);
const inWords = (n: number) => ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"][n] ?? String(n);

/** One person inside a job: who, what they asked, and the exact words that will go out. It reads as a letter until the owner wants to change it. */
function Person({ p, on, toggle, words, change, editing, problem, pick, first }: { p: Piece; on: boolean; toggle: () => void; words: string | null; change: (t: string) => void; editing: boolean; problem?: string; pick: boolean; first: boolean }) {
  const [open, setOpen] = useState(!pick || first), body = p.words != null || !!p.theyWrote;
  return <li className="fd-person" data-off={!on || undefined}>
    <div>{pick && <label><input type="checkbox" checked={on} onChange={toggle} aria-label={`Include ${p.name}`} /></label>}<span><strong>{p.name}</strong>{p.about && <small>{p.about}</small>}</span>{pick && body && <button className="fd-text" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Close" : p.words != null ? "Read it" : "Their note"}</button>}</div>
    {problem && <p role="alert">{problem}</p>}
    {open && p.theyWrote && <blockquote><small>They wrote</small>{p.theyWrote}</blockquote>}
    {open && words != null && (editing ? <textarea aria-label={`The words for ${p.name}`} value={words} maxLength={3000} rows={Math.min(14, words.split("\n").length + Math.ceil(words.length / 58))} onChange={(e) => change(e.target.value)} /> : <div className="fd-letter">{words}</div>)}
  </li>;
}

type Turn = { at: number; of: number; next?: Work; step: (by: number) => void };
function Card({ w, ready, onAction, turn, answered, drafts }: { drafts: Record<string, Record<string, string>>; w: Work; ready: ReadyWork; onAction: (a: Action) => void; turn: Turn; answered: (how: "yes" | "no") => void }) {
  const [off, setOff] = useState<string[]>([]), [words, setWords] = useState<Record<string, string>>(drafts[w.key] ?? {}), [all, setAll] = useState(false), [editing, setEditing] = useState(false), box = useRef<HTMLElement>(null), since = useRef(Date.now());
  const pieces = w.type === "do" ? [] : w.pieces, chosen = pieces.filter((p) => !off.includes(p.id)), busy = ready.busy?.key === w.key, many = pieces.length > 1 && (w.type === "send" || w.key === "quiet");
  const bad = w.type === "send" && w.key !== "invite" ? chosen.map((p) => ({ p, c: checkWords(words[p.id] ?? p.words) })).find((x) => "problem" in x.c) : undefined;
  const shown = all ? pieces : pieces.slice(0, 5), stop = !!ready.busy || !!bad || (w.type !== "do" && !chosen.length), written = pieces.some((p) => p.words != null);
  // A second quick click must never answer the card that has only just arrived.
  const yes = () => { if (stop || Date.now() - since.current < 500) return; answered("yes"); void ready.yes(w, chosen, words); };
  const no = () => { if (ready.busy || Date.now() - since.current < 500) return; answered("no"); void ready.no(w); };
  const keys = useRef({ yes, step: turn.step }); keys.current = { yes, step: turn.step };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement, typing = /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && (el as HTMLInputElement).type !== "checkbox";
      if (e.repeat || document.querySelector("[role=dialog]") || (typing && !box.current?.contains(el))) return;
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); keys.current.yes(); }
      else if (!typing && !e.metaKey && !e.altKey && !e.ctrlKey && (e.key === "ArrowRight" || e.key === "ArrowLeft") && !el.closest(".fd-rail")) keys.current.step(e.key === "ArrowRight" ? 1 : -1);
    };
    addEventListener("keydown", k); return () => removeEventListener("keydown", k);
  }, []);
  const change = () => { setEditing(!editing); if (!editing) setTimeout(() => box.current?.querySelector("textarea")?.focus()); };
  return <article className="fd-ready" ref={box}>
    <div className="fd-from"><p><AgentMark k={w.agent} size={34} />{agentName(w.agent)}</p>{turn.of > 1 && <div className="fd-turn"><button aria-label="The one before" onClick={() => turn.step(-1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4l-8 8 8 8" /></svg></button><span>{turn.at} of {turn.of}</span><button aria-label="The next one" onClick={() => turn.step(1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4l8 8-8 8" /></svg></button></div>}</div>
    <div className="fd-paper" tabIndex={0} role="region" aria-label={w.title}><h2>{w.title}</h2><p>{w.why}</p>
      {w.type === "do" ? w.list.length > 0 && <ul className="fd-facts">{w.list.map((t, i) => <li key={i}>{t}</li>)}</ul>
        : <ul className="fd-persons">{shown.map((p, i) => <Person key={p.id} first={i === 0} p={p} pick={many} editing={editing} on={!off.includes(p.id)} toggle={() => setOff((l) => (l.includes(p.id) ? l.filter((x) => x !== p.id) : [...l, p.id]))} words={p.words == null ? null : words[p.id] ?? p.words} change={(t) => { const next = { ...words, [p.id]: t }; drafts[w.key] = next; setWords(next); }} problem={ready.problems[p.key]} />)}</ul>}
      {pieces.length > shown.length && <button className="fd-text fd-start" onClick={() => setAll(true)}>Show the other {pieces.length - shown.length}</button>}
      {w.type !== "do" && w.page && <Link className="fd-text fd-start" to={w.page}>See the requests</Link>}</div>
    <div className="fd-answer">{bad && "problem" in bad.c && <p role="alert">{bad.p.name}: {bad.c.problem}</p>}
      <button className="fd-go fd-yes" disabled={stop} onClick={yes}>{busy ? (ready.busy!.of > 1 ? `Working on ${Math.max(1, ready.busy!.at)} of ${ready.busy!.of}` : "Doing it now") : w.type === "do" ? w.yes : chosen.length ? w.yes(chosen.length) : "Tick someone first"}</button>
      {written && <button disabled={!!ready.busy} aria-pressed={editing} onClick={change}>{editing ? "Done changing" : "Change it"}</button>}
      {w.type === "do" && w.other && <button onClick={() => onAction(w.other!.action)}>{w.other.label}</button>}
      <button disabled={!!ready.busy} onClick={no}>{w.type === "do" || w.key === "quiet" ? "Not today" : "No"}</button>
      {turn.next && <button className="fd-nextup" onClick={() => turn.step(1)}>Next: {turn.next.title}</button>}</div>
  </article>;
}

export function ReadyPage({ f, team, ready, go, onEdit, onLink, desk, onYes }: Props) {
  const [picked, setPicked] = useState<string | null>(null), [adding, setAdding] = useState(false), top = useRef<HTMLDivElement>(null), h = f.data.now.minutes / 60;
  const { work } = ready, w = work.find((x) => x.key === picked) ?? work[0], ray = withRay(f.data.shared), late = ray.filter((x) => isLate(x, f.today)).length;
  const notes = f.data.shared.filter((x) => x.kind === "note" && x.created_by !== f.side && !x.done_at);
  const count = (k: AgentKey) => work.filter((x) => x.agent === k).reduce((n, x) => n + amount(x), 0);
  // The open card stays open while new requests arrive, so nobody loses words they are changing. Focus moves only after a yes or a no.
  const last = useRef<string>(), left = useRef<HTMLElement | null>(null), drafts = useRef<Record<string, Record<string, string>>>({}), how = useRef<"yes" | "no" | null>(null);
  useEffect(() => { if (ready.loading) return; if (w && picked !== w.key) setPicked(w.key); if (last.current && w?.key !== last.current && document.activeElement === document.body) top.current?.focus({ preventScroll: true }); last.current = w?.key; }, [w, picked, ready.loading]);
  const light = useRef(onYes); light.current = onYes;
  // The answered page leaves the desk where you can see it: up and away for a yes, off to the side for a no.
  useEffect(() => {
    const old = left.current, now = top.current?.querySelector<HTMLElement>(".fd-ready") ?? null;
    left.current = now;
    if (!old || old === now) return;
    const went = how.current; how.current = null;
    if (went === "yes") light.current();
    if (!went || matchMedia("(prefers-reduced-motion: reduce)").matches || !top.current) return;
    const ghost = old.cloneNode(true) as HTMLElement;
    ghost.dataset.went = went; ghost.setAttribute("aria-hidden", "true"); ghost.inert = true; ghost.addEventListener("animationend", () => ghost.remove()); setTimeout(() => ghost.remove(), 900);
    top.current.append(ghost);
  }, [w?.key, ready.loading]);
  const at = w ? work.indexOf(w) : 0, step = (by: number) => { how.current = null; if (work.length > 1) setPicked(work[(at + by + work.length) % work.length].key); };
  /** Choosing a helper opens their first piece, then the next each time after. */
  const open = (k: AgentKey) => { const l = work.filter((x) => x.agent === k); if (!l.length) return desk(k); how.current = null; setPicked(l[(l.indexOf(w!) + 1) % l.length].key); if (innerWidth <= 1100) top.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
  const onAction = (a: Action) => (a.do === "open" ? go(a.page, a.event) : a.do === "link" ? onLink(a.to) : void f.run(a));
  const add = async (words: string, clear: () => void) => { const got = readQuick(words, f.today); setAdding(true); try { await f.act.addMine([{ title: got.title, item_date: got.date, start_time: got.start != null ? toTime(got.start) : null, minutes: got.start != null ? 30 : null }]); clear(); toast(`On your list${got.date ? ` for ${dayWord(got.date, f.today)}${got.start != null ? ` at ${clock(got.start)}` : ""}` : ""}: ${got.title}`); } catch { /* the words stay in the box */ } setAdding(false); };
  const hello = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  return <div className="fd-front">
    <header className="fd-hello"><p>{hello}. It is {longDay(f.today)}.</p><h1>{ready.loading ? "Gathering what is done." : work.length ? `${inWords(work.length)} ${work.length === 1 ? "thing is" : "things are"} ready for your yes.` : ready.error ? "Something didn’t load." : "Everything is handled."}</h1></header>
    <div className="fd-main">
      {notes.map((n) => <article className="fd-panel fd-note" key={n.id}><div><h2>A note from your assistant</h2><p>{n.title}</p></div><button onClick={() => void f.act.changeWithUndo("shared", n, { done_at: new Date().toISOString() }, "Got it")}>Got it</button></article>)}
      {ready.error && <p className="fd-panel" role="alert">Some of the finished work didn’t load, so nothing from it is offered here. <button className="fd-text" onClick={ready.retry}>Try again</button></p>}
      <div className="fd-deck" ref={top} tabIndex={-1} aria-label="Ready for your yes">
        {w && !ready.loading ? <Card key={w.key} w={w} ready={ready} onAction={onAction} drafts={drafts.current} answered={(x) => { how.current = x; }} turn={{ at: at + 1, of: work.length, step, next: work.length > 1 ? work[(at + 1) % work.length] : undefined }} /> : !ready.loading && !ready.error && <article className="fd-ready fd-clear"><div className="fd-paper"><h2>Nothing needs your yes</h2><p>When somebody asks for something, the answer will be written and waiting here.</p></div></article>}</div>
      <ul className="fd-crew" aria-label="Your team, and how much each has ready">{teamFor(f.side).map((a) => { const n = count(a.key), working = team.working(a.key); return <li key={a.key}><button aria-current={w?.agent === a.key || undefined} data-has={n > 0 || undefined} onClick={() => open(a.key)}><AgentMark k={a.key} size={34} state={working ? "working" : markState(team, a.key) === "working" ? "working" : "calm"} /><strong>{a.name}</strong><span>{working ? "Working now" : n ? `${n} ready` : "All quiet"}</span></button></li>; })}</ul>
    </div>
    <aside className="fd-aside" aria-label="The club at a glance"><ClubPulse f={f} team={team} />
      {ready.decisions.length > 0 && <section className="fd-panel"><div className="fd-between"><h2>Only you</h2><small>{ready.decisions.length} waiting</small></div><ul className="fd-only">{ready.decisions.slice(0, 4).map((d) => <li key={d.key}><button onClick={() => onAction(d.action)} title={d.why}><span>{d.title}</span><Chevron /></button></li>)}</ul></section>}
      <NextRing f={f} go={go} />
      <section className="fd-panel"><div className="fd-between"><h2>Done for you</h2><small>This week</small></div>{ready.finished.length ? <ul className="fd-finished">{ready.finished.map((t) => { const [, n, rest] = t.match(/^(\d+) (.+)$/)!; return <li key={t}><b>{n}</b><span>{rest}</span></li>; })}</ul> : <p>Your first yes starts this count.</p>}
        <button className="fd-rowlink" onClick={() => go("assistant")}><span>{ray.length ? `Your assistant has ${plural(ray.length, "task")}${late ? `, ${late} late` : ""}` : "Your assistant is clear"}</span><Chevron /></button></section></aside>
    <div className="fd-panel fd-wide"><ClubToday f={f} team={team} onEdit={onEdit} toCalendar={() => go("calendar")} toEvent={(k) => go("events", k)} /></div>
    <div className="fd-panel fd-half"><NextEvents f={f} go={go} /></div>
    <div className="fd-half fd-stack"><div className="fd-panel"><WeekBars f={f} team={team} /></div>
      <section className="fd-panel"><h2>Start something</h2><Jobs team={team} agent="chief" onAsk={() => desk("chief")} /><label className="fd-check"><input type="checkbox" checked={ready.writing.on} onChange={(e) => ready.writing.set(e.target.checked)} />Have Marketing write one post a day</label><small>Off until you tick it. It uses one AI job from your Lovable credits on each day you open this page.</small></section></div>
    <div className="fd-askbar"><AskBox rows={1} team={team} agent="chief" label="Tell your team what you need" placeholder="Hand something over" onAsk={() => desk("chief")}>{(words, clear) => words.trim() ? <button type="button" disabled={adding} onClick={() => void add(words, clear)}>Add to my list</button> : null}</AskBox></div></div>;
}

const Chevron = () => <svg className="fd-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>;
/** The next club event, with how much of the room is taken when that is known. */
function NextRing({ f, go }: { f: Founder; go: Go }) {
  const e = f.data.events.find((x) => x.date >= f.today), n = useEventNumbers(f).data?.[e?.key ?? ""];
  if (!e) return null;
  const taken = n?.going ?? n?.sold, part = e.places && taken != null ? Math.min(1, taken / e.places) : null, days = daysUntil(e.date, f.today);
  return <button className="fd-panel fd-nextring" onClick={() => go("events", e.key)}><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="28" /><circle cx="32" cy="32" r="28" pathLength={100} strokeDasharray={`${(part ?? 0) * 100} 100`} /><text x="32" y="38">{days}</text></svg>
    <span><small>{days === 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`}</small><strong>{e.title}</strong><small>{part != null ? `${taken} of ${e.places} places taken` : `${cap(dayWord(e.date, f.today))}${e.start != null ? ` at ${clock(e.start)}` : ""}`}</small></span></button>;
}
