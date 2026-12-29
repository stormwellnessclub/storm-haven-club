import { useState } from "react";
import type { Founder } from "@/hooks/useFounder";
import { useSeenCalendar, type Privacy } from "@/hooks/useFounderCalendar";
import { addDays, clock, dayWord, longDay, plural, shortDay, toMinutes } from "@/lib/founder";
import { openings, type Entry, type Rules } from "@/lib/founderOffice";
import { LEVELS, LIMITED_CLUB, TIME_KINDS, timesToShare, type Proposal, type SeeLevel } from "@/lib/founderPrivacy";
import { cap, Section, Sheet } from "./bits";

/** Everything about what the assistant sees of the owner's calendar, in one place. */
export function PrivacySheet({ f, p, list, rules, ready, onClose }: { f: Founder; p: Privacy; list: Entry[]; rules: Rules; ready: boolean; onClose: () => void }) {
  const [tab, setTab] = useState<"kinds" | "times" | "preview">("kinds");
  return <Sheet title="What my assistant sees" about="Everything starts completely private. Each appointment can also be set on its own." onClose={onClose}><div className="fd-stack">
    <div className="fd-tabs" role="group" aria-label="Choose">{([["kinds", "Kinds of time"], ["times", "Times I share"], ["preview", "Preview"]] as const).map(([k, n]) => <button key={k} className="fd-btn" aria-pressed={tab === k} onClick={() => setTab(k)}>{n}</button>)}</div>
    {p.loading ? <p role="status">Opening your choices.</p> : p.error ? <p role="alert">Your choices didn’t load. <button className="fd-btn" onClick={p.retry}>Try again</button></p>
      : tab === "kinds" ? <ul className="fd-plain">{TIME_KINDS.map((k) => { const r = p.rules.find((x) => x.life === k.key); if (!r) return null; return <li key={k.key} className="fd-kind"><label><strong>{k.name}</strong><select value={r.hidden ? "private" : r.level} disabled={r.hidden} onChange={(e) => void p.setRule(k.key, { level: e.target.value as SeeLevel })}>{LEVELS.filter((l) => k.levels.includes(l.key)).map((l) => <option key={l.key} value={l.key}>{l.name}</option>)}</select></label>
          <label className="fd-check"><input type="checkbox" checked={r.hidden} onChange={(e) => void p.setRule(k.key, { hidden: e.target.checked })} />Always hide, whatever I choose on an appointment</label>{!r.hidden && r.level === "limited" && <small>{LIMITED_CLUB[k.key] ?? "They see the kind of time"}.</small>}</li>; })}</ul>
      : tab === "times" ? <Times f={f} p={p} list={list} rules={rules} ready={ready} /> : <Preview f={f} />}
  </div></Sheet>;
}

function Times({ f, p, list, rules, ready }: { f: Founder; p: Privacy; list: Entry[]; rules: Rules; ready: boolean }) {
  const [days, setDays] = useState<string[]>([]), [a, setA] = useState("09:00"), [b, setB] = useState("12:00"), [note, setNote] = useState(""), [busy, setBusy] = useState(false), choose = Array.from({ length: 14 }, (_, i) => addDays(f.today, i));
  const from = toMinutes(a), to = toMinutes(b), ok = days.length > 0 && from != null && to != null && to > from, day = (d: string) => list.filter((e) => e.day === d), clash = (d: string, s: number, e: number) => day(d).some((x) => x.start != null && !x.done && x.kind !== "event" && x.start < e && x.end > s);
  const add = async (l: { day: string; start: number; end: number; note: string | null }[]) => { setBusy(true); if (await p.addTimes(l)) { setDays([]); setNote(""); } setBusy(false); };
  const free = days.flatMap((d) => timesToShare(openings(day(d), rules, d === f.today ? f.data.now.minutes : 0)).map((x) => ({ ...x, day: d, note: note.trim() || null })));
  return <><p>Your assistant sees these times and nothing else about the day. Asking for one still waits for your yes.</p>
    <div className="fd-dates" role="group" aria-label="Which days">{choose.map((d) => <button key={d} className="fd-btn" aria-pressed={days.includes(d)} aria-label={longDay(d)} onClick={() => setDays((l) => (l.includes(d) ? l.filter((x) => x !== d) : [...l, d].sort()))}>{shortDay(d)}</button>)}</div>
    <div className="fd-form"><div className="fd-fields"><label>From<input type="time" value={a} onChange={(e) => setA(e.target.value)} /></label><label>To<input type="time" value={b} onChange={(e) => setB(e.target.value)} /></label></div><label>Anything they should know<input value={note} maxLength={300} placeholder="Calls are best" onChange={(e) => setNote(e.target.value)} /></label></div>
    {ok && days.some((d) => clash(d, from, to)) && <p className="fd-warn">You already have something in part of that. If they ask for that part, it will say it is unavailable.</p>}
    <div className="fd-row"><button className="fd-btn fd-go" disabled={!ok || busy} onClick={() => void add(days.map((d) => ({ day: d, start: from!, end: to!, note: note.trim() || null })))}>Share {days.length > 1 ? "these times" : "this time"}</button><button className="fd-btn" disabled={!free.length || busy || !ready} onClick={() => void add(free)}>Share my free hours instead{free.length ? ` (${free.length})` : ""}</button></div>
    {!ready && <small>Your schedule is still loading, or didn’t load, so free hours can’t be worked out yet.</small>}
    {p.times.length > 0 ? <ul className="fd-plain fd-shared">{p.times.map((x) => <li key={x.id}><strong>{cap(dayWord(x.day, f.today))}, {clock(toMinutes(x.start_time)!)} to {clock(toMinutes(x.end_time)!)}</strong>{x.note && <small>{x.note}</small>}<button className="fd-btn" aria-label={`Stop sharing ${longDay(x.day)}, ${clock(toMinutes(x.start_time)!)}`} onClick={() => void p.removeTime(x.id)}>Stop sharing</button></li>)}</ul> : <p>You are not sharing any times.</p>}</>;
}

function Preview({ f }: { f: Founder }) {
  const [start, setStart] = useState(f.today), to = addDays(start, 6), q = useSeenCalendar(start, to), days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  return <><div className="fd-between"><strong>{shortDay(start)} to {shortDay(to)}</strong><div className="fd-row"><button className="fd-btn" aria-label="The week before" onClick={() => setStart(addDays(start, -7))}>‹</button><button className="fd-btn" aria-label="The next week" onClick={() => setStart(addDays(start, 7))}>›</button></div></div>
    <small>This is the database’s own answer to your assistant, not a drawing of it. Work on your shared list and club events also show on their calendar.</small>
    {q.isLoading ? <p role="status">Reading it as they would.</p> : q.isError ? <p role="alert">The preview didn’t load. <button className="fd-btn" onClick={() => void q.refetch()}>Try again</button></p> : !q.data!.open ? <p>Their calendar is hidden in Team Access, so they see none of this.</p>
      : <ul className="fd-plain">{days.map((d) => { const e = q.data!.entries.filter((x) => x.day === d), t = q.data!.times.filter((x) => x.day === d); return <li key={d}><strong>{longDay(d)}</strong>{e.map((x, i) => <small key={i}>{x.start == null ? "Any time" : `${clock(x.start)} to ${clock(x.end!)}`}: {x.title}{x.note ? `. ${x.note}` : ""}</small>)}{t.map((x) => <small key={x.id}>{clock(x.start)} to {clock(x.end)}: open to ask for{x.note ? `. ${x.note}` : ""}</small>)}{!e.length && !t.length && <small>Nothing</small>}</li>; })}</ul>}</>;
}

/** What the assistant asked for. Nothing is on the calendar until the owner says yes. */
export function Asked({ f, p }: { f: Founder; p: Privacy }) {
  if (p.error) return <p role="alert">Requests from your assistant didn’t load. <button className="fd-text" onClick={p.retry}>Try again</button></p>;
  if (!p.asked.length) return null;
  return <Section title={`Your assistant asked for ${plural(p.asked.length, "time")}`}><ul className="fd-stack">{p.asked.map((x) => <One key={x.id} f={f} p={p} x={x} />)}</ul></Section>;
}
function One({ f, p, x }: { f: Founder; p: Privacy; x: Proposal }) {
  const [words, setWords] = useState(""), [busy, setBusy] = useState(false), [clash, setClash] = useState<string[] | null>(null);
  const go = async (yes: boolean, anyway = false) => { setBusy(true); const r = await p.answer(x.id, yes, { words, anyway }); if (r.with) setClash(r.with); setBusy(false); };
  return <li className="fd-notice"><strong>{x.change ? "Move: " : ""}{x.title}</strong><small>{cap(dayWord(x.day, f.today))}, {clock(x.start)} to {clock(x.start + x.minutes)}{x.note ? `. ${x.note}` : ""}</small>
    <input aria-label={`Your answer about ${x.title}`} placeholder="A word back, if you like" maxLength={2000} value={words} onChange={(e) => setWords(e.target.value)} />
    {clash && <p className="fd-warn" role="alert">You already have {clash.join(" and ")} then. Your assistant hasn’t been told.</p>}
    <div className="fd-row"><button className="fd-go" disabled={busy} onClick={() => void go(true, !!clash)}>{clash ? "Put it in anyway" : "Yes"}</button><button disabled={busy} onClick={() => void go(false)}>No</button></div></li>;
}
