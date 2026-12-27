import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import type { Founder } from "@/hooks/useFounder";
import type { Team } from "@/hooks/useFounderAgents";
import type { ReadyWork } from "@/hooks/useFounderWork";
import { clock, dayWord, longDay, plural, readQuick, toTime, withRay, isLate, type Action, type PageKey } from "@/lib/founder";
import { agentName, dayInWords, teamFor, type AgentKey } from "@/lib/founderAgents";
import type { Piece, Work } from "@/lib/founderWork";
import { checkWords } from "../../../supabase/functions/founder-reply/rules";
import { AgentMark } from "./AgentMark";
import { AskBox, Jobs, markState } from "./TeamPage";
import { ClubToday, WeekBars } from "./ClubToday";
import { NextEvents } from "./TodayPage";
import { Section, type Editing } from "./bits";

type Go = (page: PageKey, event?: string) => void;
type Props = { f: Founder; team: Team; ready: ReadyWork; go: Go; onEdit: (e: Editing) => void; onLink: (to: string) => void; desk: (k: AgentKey) => void };
const amount = (w: Work) => (w.type === "do" ? 1 : w.pieces.length);

/** One person inside a job: who, what they asked, and the exact words that will go out. */
function Person({ p, on, toggle, words, change, problem, pick, first }: { p: Piece; on: boolean; toggle: () => void; words: string | null; change: (t: string) => void; problem?: string; pick: boolean; first: boolean }) {
  const [open, setOpen] = useState(!pick || first), body = p.words != null || !!p.theyWrote;
  return <li className="fd-person" data-off={!on || undefined}>
    <div>{pick && <label><input type="checkbox" checked={on} onChange={toggle} aria-label={`Include ${p.name}`} /></label>}<span><strong>{p.name}</strong>{p.about && <small>{p.about}</small>}</span>{pick && body && <button className="fd-text" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Close" : p.words != null ? "Read it" : "Their note"}</button>}</div>
    {problem && <p role="alert">{problem}</p>}
    {open && p.theyWrote && <blockquote><small>They wrote</small>{p.theyWrote}</blockquote>}
    {open && words != null && <textarea aria-label={`The words for ${p.name}`} value={words} maxLength={3000} rows={Math.min(14, words.split("\n").length + Math.ceil(words.length / 90))} onChange={(e) => change(e.target.value)} />}
  </li>;
}

function Card({ w, ready, onAction }: { w: Work; ready: ReadyWork; onAction: (a: Action) => void }) {
  const [off, setOff] = useState<string[]>([]), [words, setWords] = useState<Record<string, string>>({}), [all, setAll] = useState(false);
  const pieces = w.type === "do" ? [] : w.pieces, chosen = pieces.filter((p) => !off.includes(p.id)), busy = ready.busy?.key === w.key, many = w.type === "send" || w.key === "quiet";
  const bad = w.type === "send" && w.key !== "invite" ? chosen.map((p) => ({ p, c: checkWords(words[p.id] ?? p.words) })).find((x) => "problem" in x.c) : undefined;
  const shown = all ? pieces : pieces.slice(0, 5);
  return <article className="fd-ready" data-agent={w.agent}>
    <p className="fd-from"><AgentMark k={w.agent} size={40} />From {agentName(w.agent)}</p>
    <h2>{w.title}</h2><p>{w.why}</p>
    {w.type === "do" ? w.list.length > 0 && <ul className="fd-facts">{w.list.map((t, i) => <li key={i}>{t}</li>)}</ul>
      : <ul className="fd-persons">{shown.map((p, i) => <Person key={p.id} first={i === 0} p={p} pick={many} on={!off.includes(p.id)} toggle={() => setOff((l) => (l.includes(p.id) ? l.filter((x) => x !== p.id) : [...l, p.id]))} words={p.words == null ? null : words[p.id] ?? p.words} change={(t) => setWords((x) => ({ ...x, [p.id]: t }))} problem={ready.problems[p.key]} />)}</ul>}
    {pieces.length > shown.length && <button className="fd-text fd-start" onClick={() => setAll(true)}>Show the other {pieces.length - shown.length}</button>}
    {bad && "problem" in bad.c && <p role="alert">{bad.p.name}: {bad.c.problem}</p>}
    <div className="fd-row"><button className="fd-go fd-yes" disabled={!!ready.busy || !!bad || (w.type !== "do" && !chosen.length)} onClick={() => void ready.yes(w, chosen, words)}>{busy ? (ready.busy!.of > 1 ? `Working on ${Math.max(1, ready.busy!.at)} of ${ready.busy!.of}` : "Doing it now") : w.type === "do" ? w.yes : chosen.length ? w.yes(chosen.length) : "Tick someone first"}</button>
      <button disabled={!!ready.busy} onClick={() => void ready.no(w)}>{w.type === "do" || w.key === "quiet" ? "Not today" : "No"}</button>
      {w.type === "do" && w.other && <button className="fd-text" onClick={() => onAction(w.other!.action)}>{w.other.label}</button>}
      {w.type !== "do" && w.page && <Link className="fd-text" to={w.page}>See the requests</Link>}</div>
  </article>;
}

export function ReadyPage({ f, team, ready, go, onEdit, onLink, desk }: Props) {
  const [picked, setPicked] = useState<string | null>(null), [adding, setAdding] = useState(false), top = useRef<HTMLDivElement>(null), h = f.data.now.minutes / 60;
  const { work } = ready, w = work.find((x) => x.key === picked) ?? work[0], ray = withRay(f.data.shared), late = ray.filter((x) => isLate(x, f.today)).length;
  const notes = f.data.shared.filter((x) => x.kind === "note" && x.created_by !== f.side && !x.done_at);
  const count = (k: AgentKey) => work.filter((x) => x.agent === k).reduce((n, x) => n + amount(x), 0);
  // The open card stays open while new requests arrive, so nobody loses words they are changing. Focus moves only after a yes or a no.
  const last = useRef<string>();
  useEffect(() => { if (ready.loading) return; if (w && picked !== w.key) setPicked(w.key); if (last.current && w?.key !== last.current && document.activeElement === document.body) top.current?.focus({ preventScroll: true }); last.current = w?.key; }, [w, picked, ready.loading]);
  const onAction = (a: Action) => (a.do === "open" ? go(a.page, a.event) : a.do === "link" ? onLink(a.to) : void f.run(a));
  const add = async (words: string, clear: () => void) => { const got = readQuick(words, f.today); setAdding(true); try { await f.act.addMine([{ title: got.title, item_date: got.date, start_time: got.start != null ? toTime(got.start) : null, minutes: got.start != null ? 30 : null }]); clear(); toast(`On your list${got.date ? ` for ${dayWord(got.date, f.today)}${got.start != null ? ` at ${clock(got.start)}` : ""}` : ""}: ${got.title}`); } catch { /* the words stay in the box */ } setAdding(false); };
  return <div className="fd-page">
    <header className="fd-hero"><div><p>{longDay(f.today)}</p><h1>{h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"}. {ready.loading ? "Gathering what is done." : work.length ? `${plural(work.length, "thing")} ${work.length === 1 ? "is" : "are"} ready for your yes.` : "Everything is handled."}</h1><p>{dayInWords(team.view)}</p></div>
      <ul className="fd-crew">{teamFor(f.side).map((a) => { const n = count(a.key), s = markState(team, a.key), first = work.find((x) => x.agent === a.key); return <li key={a.key}><button data-agent={a.key} data-has={n > 0 || undefined} onClick={() => { if (first) { setPicked(first.key); top.current?.focus(); } else desk(a.key); }}><AgentMark k={a.key} size={44} state={s === "working" ? "working" : n ? "ready" : "calm"} /><strong>{a.name}</strong><span>{s === "working" ? "Working now" : n ? `${n} ready` : "Nothing waiting"}</span></button></li>; })}</ul></header>
    {notes.map((n) => <article className="fd-note" key={n.id}><h3>A note from your assistant</h3><p>{n.title}</p><button onClick={() => void f.act.changeWithUndo("shared", n, { done_at: new Date().toISOString() }, "Got it")}>Got it</button></article>)}
    {ready.error && <p role="alert">Some of the finished work didn’t load, so nothing from it is offered here. <button className="fd-text" onClick={ready.retry}>Try again</button></p>}
    <div className="fd-deck" ref={top} tabIndex={-1} aria-label="Ready for your yes">
      {w && !ready.loading ? <Card key={w.key} w={w} ready={ready} onAction={onAction} /> : !ready.loading && <article className="fd-ready" data-agent="chief"><h2>Nothing needs your yes</h2><p>When somebody asks for something, the answer will be written and waiting here.</p></article>}
      {work.length > 1 && !ready.loading && <nav aria-label="Also ready"><h2>Also ready</h2>{work.filter((x) => x !== w).slice(0, 6).map((x) => <button key={x.key} data-agent={x.agent} onClick={() => { setPicked(x.key); top.current?.focus(); }}><AgentMark k={x.agent} size={30} /><span>{x.title}</span></button>)}{work.length > 7 && <p>And {work.length - 7} more after these.</p>}</nav>}</div>
    <div className="fd-two"><Section title="Only you can settle these">{ready.decisions.length ? <ul className="fd-plain fd-only">{ready.decisions.map((d) => <li key={d.key} className="fd-between"><span><strong>{d.title}</strong><small>{d.why}</small></span><button onClick={() => onAction(d.action)}>{d.label}</button></li>)}</ul> : <p>Nothing. The rest is being looked after.</p>}</Section>
      <Section title="Done for you this week">{ready.finished.length ? <ul className="fd-finished">{ready.finished.map((t) => { const [, n, rest] = t.match(/^(\d+) (.+)$/)!; return <li key={t}><b>{n}</b><span>{rest}</span></li>; })}</ul> : <p>Your first yes starts this count.</p>}
        <p>{ray.length ? <>Your assistant has {plural(ray.length, "task")}{late ? `, ${late} late` : ""}. </> : "Nothing is open with your assistant. "}<button className="fd-text" onClick={() => go("assistant")}>Open their page</button></p></Section></div>
    <ClubToday f={f} team={team} onEdit={onEdit} toCalendar={() => go("calendar")} toEvent={(k) => go("events", k)} />
    <div className="fd-two"><NextEvents f={f} go={go} /><WeekBars f={f} team={team} /></div>
    <section className="fd-askfor" data-agent="chief"><div><h2>Hand something over</h2><p>Say it the way you would to a person. You can watch them work, and what they write comes back to the top of this page.</p>
        <label className="fd-check"><input type="checkbox" checked={ready.writing.on} onChange={(e) => ready.writing.set(e.target.checked)} />Have Marketing write one post a day</label><small>Off until you tick it. It uses one AI job from your Lovable credits on each day you open this page.</small></div>
      <div className="fd-stack"><AskBox team={team} agent="chief" label="Tell your team what you need" placeholder="Plan the January tasting, or call the florist tomorrow at 3pm" onAsk={() => desk("chief")}>{(words, clear) => <button type="button" disabled={!words.trim() || adding} onClick={() => void add(words, clear)}>Just add it to my list</button>}</AskBox><Jobs team={team} agent="chief" onAsk={() => desk("chief")} /></div></section></div>;
}
