import { useState } from "react";
import { Link } from "react-router-dom";
import type { Founder } from "@/hooks/useFounder";
import type { ReadyWork } from "@/hooks/useFounderWork";
import type { Cases, Taught } from "@/hooks/useOffice";
import { addDays, clock, dayWord, detroitParts, plural, type Action, type SharedItem } from "@/lib/founder";
import { FINDERS, type FounderCase } from "@/lib/founderOffice";
import type { Decision, Piece, Work } from "@/lib/founderWork";
import { agentName, type AgentKey } from "@/lib/founderAgents";
import { checkWords } from "../../../supabase/functions/founder-reply/rules";
import { cap, PageHead, Section, Sheet } from "./bits";

export type DeskItem = { key: string; rank: number; title: string; why: string; from: string; c?: FounderCase; w?: Work; d?: Decision; s?: SharedItem };
/** Everything that needs an answer, from every part of the office, in one order. */
export function deskItems(cases: Cases, ready: ReadyWork, shared: SharedItem[], owner: boolean): DeskItem[] {
  if (!owner) return [];
  return [
    ...cases.open.map((c) => ({ key: `case:${c.id}`, rank: c.rank, title: c.title, why: c.summary, from: agentName(c.agent as AgentKey), c })),
    ...shared.filter((s) => s.kind === "task" && !s.done_at && ["review", "blocked"].includes(s.stage ?? "")).map((s) => ({ key: `shared:${s.id}`, rank: s.stage === "review" ? 88 : 91, title: s.stage === "review" ? `Your assistant finished “${s.title}”` : `Your assistant is stuck on “${s.title}”`, why: s.stage === "review" ? "Have a look, then say it’s done or send it back." : "See what is in the way.", from: "Your assistant", s })),
    ...shared.filter((s) => s.offer === "open" && !s.done_at && !s.revoked_at).map((s) => ({ key: `offer:${s.id}`, rank: 87, title: `Your assistant offers to take over “${s.title}”`, why: s.offer_words ?? "Read the offer and answer.", from: "Your assistant", s })),
    ...ready.work.map((w, i) => ({ key: `work:${w.key}`, rank: (w.type === "send" ? 86 : w.type === "hand" ? 58 : 66) - i * 0.01, title: w.title, why: w.why, from: agentName(w.agent), w })),
    ...ready.decisions.map((d, i) => ({ key: `yours:${d.key}`, rank: 74 - i * 0.01, title: d.title, why: d.why, from: "Only you can do this", d })),
  ].sort((a, b) => b.rank - a.rank);
}

function CaseReview({ f, c, cases, taught, onClose }: { f: Founder; c: FounderCase; cases: Cases; taught: Taught; onClose: () => void }) {
  const [words, setWords] = useState(c.proposal), [read] = useState(c.version), [saying, setSaying] = useState<"" | "no" | "later">(""), [reason, setReason] = useState(""), [remember, setRemember] = useState(false), [until, setUntil] = useState(addDays(f.today, 3)), [busy, setBusy] = useState(false), at = detroitParts(c.checked_at), moved = c.version !== read, own = { ...c, version: read };
  const go = async (k: "yes" | "no" | "later") => { setBusy(true); const ok = await cases.answer(own, k, k === "yes" ? words.trim() : "", { reason, until: k === "later" ? until : undefined }); if (ok && k === "no" && remember && reason.trim()) await taught.teach(c.agent, `${FINDERS[c.finder] ?? "This kind of matter"}: ${reason.trim()}`, c.title); setBusy(false); if (ok) onClose(); };
  return <Sheet title={c.title} about={c.summary} onClose={onClose}><div className="fd-review">
    {moved && <p className="fd-warn" role="alert">The facts changed while this was open. <button className="fd-btn" onClick={onClose}>Close and read the latest</button></p>}
    <section><h3>What the records say</h3><dl className="fd-facts-list">{c.evidence.map((e) => <div key={e.what}><dt>{e.what}<small>{e.from}</small></dt><dd>{e.found}</dd></div>)}</dl><small>Checked {dayWord(at.date, f.today)} at {clock(at.minutes)}.</small></section>
    {c.unknowns.length > 0 && <section><h3>What isn’t known</h3><ul className="fd-bullets">{c.unknowns.map((u) => <li key={u}>{u}</li>)}</ul></section>}
    {c.options.length > 1 && <section><h3>Your choices</h3><div className="fd-choices">{c.options.map((o) => <button key={o.key} className="fd-btn" aria-pressed={words === o.words} onClick={() => setWords(o.words)}>{o.name}</button>)}</div></section>}
    <section><h3>What your assistant will read</h3><textarea aria-label="The words your assistant will read" rows={6} maxLength={3900} value={words} onChange={(e) => setWords(e.target.value)} /><small>{c.on_yes.do === "message" ? "It goes to them as a message on that task." : `Your yes gives them this one task${c.on_yes.by ? `, due ${dayWord(c.on_yes.by, f.today)}` : ""}. Nothing else happens.`}</small></section>
    {c.if_silent && <p className="fd-soft">If you say nothing: {c.if_silent[0].toLowerCase()}{c.if_silent.slice(1)}</p>}
    {saying === "no" && <section className="fd-form"><label>Why not? You can leave this empty.<input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={400} autoFocus /></label><label className="fd-check"><input type="checkbox" checked={remember} disabled={!reason.trim()} onChange={(e) => setRemember(e.target.checked)} />Have your agents remember this</label></section>}
    {saying === "later" && <section className="fd-form"><label>Bring it back on<input type="date" min={addDays(f.today, 1)} value={until} onChange={(e) => setUntil(e.target.value)} /></label></section>}
    <div className="fd-row fd-stick">{saying ? <><button className="fd-go" disabled={busy || moved || (saying === "later" && until <= f.today)} onClick={() => void go(saying)}>{saying === "no" ? "Close it" : "Set it aside"}</button><button onClick={() => setSaying("")}>Back</button></> : <><button className="fd-go" disabled={busy || moved || !words.trim()} onClick={() => void go("yes")}>{busy ? "Doing it" : c.on_yes.do === "message" ? "Yes, send it" : "Yes, give it to them"}</button><button disabled={busy || moved} onClick={() => setSaying("later")}>Later</button><button disabled={busy || moved} onClick={() => setSaying("no")}>No</button></>}{c.on_yes.link && <Link className="fd-button" to={c.on_yes.link}>Open the record</Link>}</div></div></Sheet>;
}

function Person({ p, on, toggle, words, change, problem, many, first }: { p: Piece; on: boolean; toggle: () => void; words: string | null; change: (t: string) => void; problem?: string; many: boolean; first: boolean }) {
  const [open, setOpen] = useState(first);
  return <li className="fd-person" data-off={!on || undefined}><div>{many && <label><input type="checkbox" checked={on} onChange={toggle} aria-label={`Include ${p.name}`} /></label>}<span><strong>{p.name}</strong>{p.about && <small>{p.about}</small>}</span>{(words != null || p.theyWrote) && <button className="fd-text" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Close" : "Read it"}</button>}</div>
    {problem && <p role="alert">{problem}</p>}{open && p.theyWrote && <blockquote><small>They wrote</small>{p.theyWrote}</blockquote>}
    {open && words != null && <textarea aria-label={`The words for ${p.name}`} value={words} maxLength={9000} rows={Math.min(14, words.split("\n").length + Math.ceil(words.length / 58))} onChange={(e) => change(e.target.value)} />}</li>;
}
function WorkReview({ w, ready, onAction, onClose }: { w: Work; ready: ReadyWork; onAction: (a: Action) => void; onClose: () => void }) {
  const [off, setOff] = useState<string[]>([]), [words, setWords] = useState<Record<string, string>>({}), pieces = w.type === "do" ? [] : w.pieces, chosen = pieces.filter((p) => !off.includes(p.id)), many = pieces.length > 1 && (w.type === "send" || w.key === "quiet"), mine = ready.busy?.key === w.key;
  const bad = w.type === "send" && w.key !== "invite" ? chosen.map((p) => ({ p, c: checkWords(words[p.id] ?? p.words) })).find((x) => "problem" in x.c) : undefined, stop = !!ready.busy || !!bad || (w.type !== "do" && !chosen.length);
  const yes = async () => { if (stop) return; await ready.yes(w, chosen, words); if (w.type === "do") onClose(); };
  return <Sheet title={w.title} about={w.why} onClose={onClose}><div className="fd-review">
    {w.type === "do" ? w.list.length > 0 && <ul className="fd-bullets">{w.list.map((t, i) => <li key={i}>{t}</li>)}</ul> : <ul className="fd-persons">{pieces.map((p, i) => <Person key={p.id} p={p} first={i === 0} many={many} on={!off.includes(p.id)} toggle={() => setOff((l) => (l.includes(p.id) ? l.filter((x) => x !== p.id) : [...l, p.id]))} words={p.words == null ? null : words[p.id] ?? p.words} change={(t) => setWords({ ...words, [p.id]: t })} problem={ready.problems[p.key]} />)}</ul>}
    {w.type === "send" && <p className="fd-soft">Your yes sends {chosen.length === 1 ? "this" : `these ${chosen.length}`} by email from the club, exactly as written.</p>}{bad && "problem" in bad.c && <p role="alert">{bad.p.name}: {bad.c.problem}</p>}
    <div className="fd-row fd-stick"><button className="fd-go" disabled={stop} onClick={() => void yes()}>{mine ? (ready.busy!.of > 1 ? `Working on ${Math.max(1, ready.busy!.at)} of ${ready.busy!.of}` : "Doing it now") : w.type === "do" ? w.yes : chosen.length ? w.yes(chosen.length) : "Tick someone first"}</button>{w.type === "do" && w.other && <button onClick={() => { onAction(w.other!.action); onClose(); }}>{w.other.label}</button>}<button disabled={!!ready.busy} onClick={() => { void ready.no(w); onClose(); }}>{w.type === "do" || w.key === "quiet" ? "Not today" : "No"}</button>{w.type !== "do" && w.page && <Link className="fd-button" to={w.page}>See the requests</Link>}</div></div></Sheet>;
}
/** Opens the right panel for whatever needs an answer. */
export function Review({ f, x, cases, ready, taught, onAction, onThread, onClose }: { f: Founder; x: DeskItem; cases: Cases; ready: ReadyWork; taught: Taught; onAction: (a: Action) => void; onThread: (id: string) => void; onClose: () => void }) {
  if (x.c) return <CaseReview f={f} c={x.c} cases={cases} taught={taught} onClose={onClose} />;
  if (x.w) return <WorkReview w={x.w} ready={ready} onAction={onAction} onClose={onClose} />;
  return <Sheet title={x.title} about={x.why} onClose={onClose}><div className="fd-row"><button className="fd-go" onClick={() => { onClose(); if (x.s) onThread(x.s.id); else if (x.d) onAction(x.d.action); }}>{x.s ? "Open it" : x.d?.label ?? "Open"}</button></div></Sheet>;
}

export function DecisionsPage({ f, desk, cases, ready, loading, review, onThread }: { f: Founder; desk: DeskItem[]; cases: Cases; ready: ReadyWork; loading: boolean; review: (key: string) => void; onThread: (id: string) => void }) {
  const limit = f.data.settings?.decisions_a_day ?? 5, [all, setAll] = useState(false), l = all ? desk : desk.slice(0, limit), at = cases.lastCheck ? detroitParts(cases.lastCheck) : null, past = cases.settled.slice(0, 20);
  const item = (id: string) => f.data.shared.find((s) => s.case_id === id);
  return <div className="fd-page"><PageHead title="Decisions" action={<button disabled={cases.checking} onClick={() => void cases.check(true)}>{cases.checking ? "Checking" : "Check the club now"}</button>}>{at ? `Your records were last checked ${dayWord(at.date, f.today)} at ${clock(at.minutes)}. ` : ""}Each one has the facts, what isn’t known, and a recommendation.</PageHead>
    {cases.error && <p className="fd-note" role="alert">These didn’t load. <button onClick={cases.retry}>Try again</button></p>}{ready.error && <p className="fd-note" role="alert">Some requests from members didn’t load, so they aren’t offered here. <button onClick={ready.retry}>Try again</button></p>}
    {l.length > 0 ? <ul className="fd-cards">{l.map((x) => <li key={x.key}><button onClick={() => review(x.key)} data-hot={x.rank >= 88 || undefined}><small className="fd-label">{x.from}</small><strong>{x.title}</strong><span>{x.why}</span><em>{x.c ? "Read the facts" : x.w ? "See what’s ready" : "Open"}</em></button></li>)}</ul> : !loading && !cases.error && <p>Nothing is waiting for an answer.</p>}
    {desk.length > limit && <button className="fd-start" onClick={() => setAll(!all)}>{all ? `Show only the first ${limit}` : `${desk.length - limit} more can wait. Show them`}</button>}
    <div className="fd-two">{cases.following.length > 0 && <Section title="You said yes, and it’s under way"><ul className="fd-rows">{cases.following.map((c) => { const s = item(c.id); return <li key={c.id}><button disabled={!s} onClick={() => s && onThread(s.id)}><span><strong>{c.title}</strong><small>{s ? `With your assistant${s.item_date ? `, due ${dayWord(s.item_date, f.today)}` : ""}` : "With your assistant"}</small></span></button></li>; })}</ul></Section>}
      <Section title="What was decided">{past.length || cases.later.length ? <ul className="fd-plain">{cases.later.map((c) => <li key={c.id}><strong>{c.title}</strong><small>Comes back {c.later_until ? dayWord(c.later_until, f.today) : "later"}.</small></li>)}{past.map((c) => { const a = cases.approvals.find((x) => x.case_id === c.id); return <li key={c.id}><strong>{c.title}</strong><small>{c.state === "verified" ? c.result ?? "Finished." : c.state === "gone" ? c.result ?? "This settled without you." : `You said no${a?.reason ? `: ${a.reason}` : ""}.`}</small></li>; })}</ul> : <p>Your answers, and what came of them, are kept here.</p>}</Section>
      {ready.finished.length > 0 && <Section title="Done for you this week"><p>{cap(ready.finished.join(", "))}.</p></Section>}
      <Section title="What gets checked"><ul className="fd-bullets">{Object.values(FINDERS).map((n) => <li key={n}>{n}</li>)}</ul><p className="fd-soft">These checks add up your own records. They don’t use AI or cost anything. {plural(limit, "decision")} are shown at a time.</p><label className="fd-inline">Show me at most<select value={limit} onChange={(e) => f.quiet(f.act.setSettings({ decisions_a_day: Number(e.target.value) }))}>{[3, 5, 8, 12].map((n) => <option key={n}>{n}</option>)}</select></label></Section></div></div>;
}
