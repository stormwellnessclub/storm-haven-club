import { useState } from "react";
import type { Founder } from "@/hooks/useFounder";
import { useKept } from "@/hooks/useKept";
import { useFigures } from "@/hooks/useOffice";
import type { RecordKey } from "@/lib/founderRecords";
import { addDays, clock, detroitParts, monthDay, shortDay, dayWord } from "@/lib/founder";
import { compare, METRICS, type FigureDay, type MetricKey } from "@/lib/founderOffice";
import { Sheet } from "./bits";

const COLOR = ["#ffb593", "#c9adff", "#a9dbce", "#ebcb88"], ALL = Object.keys(METRICS) as MetricKey[];
const path = (v: number[], w: number, h: number) => { const lo = Math.min(...v), hi = Math.max(...v), d = hi - lo || 1; return v.map((n, i) => [v.length > 1 ? (i * w) / (v.length - 1) : 0, hi === lo ? h / 2 : h - ((n - lo) / d) * h] as const); };
const line = (p: readonly (readonly [number, number])[]) => `M${p.map((x) => x.join(",")).join(" L")}`;
/** A day with nothing to measure is left out, never drawn as zero. */
const known = (k: MetricKey, l: FigureDay[]) => l.map((d) => ({ day: d.day, n: METRICS[k].one(d) })).filter((x): x is { day: string; n: number } => x.n != null);

function Choose({ f, have, onClose }: { f: Founder; have: MetricKey[]; onClose: () => void }) {
  const [on, setOn] = useState(have);
  return <Sheet title="The four figures you see first" onClose={onClose}><div className="fd-form">{ALL.map((k) => <label className="fd-check" key={k}><input type="checkbox" checked={on.includes(k)} disabled={!on.includes(k) && on.length >= 4} onChange={() => setOn((l) => (l.includes(k) ? l.filter((x) => x !== k) : [...l, k]))} /><span>{METRICS[k].name}<small>From {METRICS[k].from.toLowerCase()}</small></span></label>)}
    <button className="fd-go" disabled={on.length !== 4} onClick={() => { f.quiet(f.act.setSettings({ metrics: on })); onClose(); }}>{on.length === 4 ? "Show these" : `Pick ${4 - on.length} more`}</button></div></Sheet>;
}
/** Which figures, how they are changing, and exactly where each came from. */
type Show = (k: RecordKey, from: string, to: string) => void;
export function useBoard(f: Founder, show: Show) {
  const q = useFigures(f), saved = (f.data.settings?.metrics ?? []).filter((k): k is MetricKey => k in METRICS), keys = [...new Set([...saved, ...ALL])].slice(0, 4) as MetricKey[], [picked, pick] = useKept<MetricKey | null>("figure", null), [span, setSpan] = useKept("span", 7, (n) => [7, 14, 28].includes(n));
  /** Opens the records for the last `n` full days, which are the days the figure counts. */
  const open = (k: MetricKey, n: number) => { const to = q.data?.through ?? addDays(f.today, -1); show(k, addDays(to, 1 - n), to); };
  return { q, show, open, keys, now: picked && keys.includes(picked) ? picked : keys[0], pick, span, setSpan };
}
type Board = ReturnType<typeof useBoard>;
export function Tiles({ f, b }: { f: Founder; b: Board }) {
  const [choosing, setChoosing] = useState(false), days = b.q.data?.days ?? [];
  if (b.q.isError) return <p className="fd-panel" role="alert">Your figures didn’t load. <button className="fd-text" onClick={() => b.q.refetch()}>Try again</button></p>;
  return <><div className="fd-tiles">{b.keys.map((k, i) => { const m = METRICS[k], c = compare(k, days, 7), v = known(k, days.slice(-7)).map((x) => x.n);
    return <button key={k} aria-pressed={k === b.now} title="See the records" onClick={() => { b.pick(k); b.open(k, 7); }}><small>{m.name}, last 7 days</small><b>{b.q.isLoading ? "…" : c.now == null ? "No data" : m.say(c.now)}</b><span data-up={(c.change ?? 0) > 0 || undefined}>{c.change == null ? "Nothing to compare yet" : c.change === 0 ? "Same as the week before" : `${c.change > 0 ? "Up" : "Down"} ${Math.abs(c.change)}${k === "classes" ? " points" : "%"} on the week before`}</span>{v.length > 1 && <svg viewBox="-2 -2 104 38" aria-hidden="true"><path d={line(path(v, 100, 34))} stroke={COLOR[i]} /></svg>}</button>; })}</div>
    {choosing && <Choose f={f} have={b.keys} onClose={() => setChoosing(false)} />}<button className="fd-text fd-start fd-pick" onClick={() => setChoosing(true)}>Choose these figures</button></>;
}
export function Trend({ f, b }: { f: Founder; b: Board }) {
  const [at, setAt] = useState<number | null>(null), m = METRICS[b.now], color = COLOR[b.keys.indexOf(b.now)], l = known(b.now, (b.q.data?.days ?? []).slice(-b.span)), p = path(l.map((x) => x.n), 480, 122), here = l[at != null && at < l.length ? at : l.length - 1], read = b.q.data?.read_at ? detroitParts(b.q.data.read_at) : null, money = b.q.data?.money_read_at ? detroitParts(b.q.data.money_read_at) : null, every = b.span > 14 ? 4 : b.span > 7 ? 2 : 1;
  return <section className="fd-section fd-trend"><div className="fd-between"><h2>{m.name}</h2><div className="fd-tabs" role="group" aria-label="How many days">{[7, 14, 28].map((n) => <button key={n} aria-pressed={b.span === n} onClick={() => { b.setSpan(n); setAt(null); }}>{n} days</button>)}</div></div>
    {l.length < 2 ? <p>{b.q.isLoading ? "Reading your records." : "There isn’t enough here to draw yet."}</p> : <><p className="fd-readout" aria-live="polite"><b>{m.say(here.n)}</b> {shortDay(here.day)}</p>
      <svg className="fd-chart" key={`${b.now}${b.span}`} viewBox="-18 -14 516 172" role="group" aria-label={`${m.name}, ${b.span} days`}><defs><linearGradient id="fd-wash" x2="0" y2="1"><stop stopColor={color} stopOpacity=".32" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
        {[0, 40, 80, 120].map((y) => <path key={y} className="fd-gridline" d={`M0 ${y}h480`} />)}<path d={`${line(p)} L480 137 H0 Z`} fill="url(#fd-wash)" /><path className="fd-trace" pathLength={1} d={line(p)} stroke={color} />
        {p.map(([x, y], i) => <g key={l[i].day}><circle cx={x} cy={y} r={here === l[i] ? 6 : b.span > 14 ? 2.6 : 4} fill={color} /><rect x={x - 240 / l.length} y={-14} width={480 / l.length} height={152} fill="transparent" tabIndex={0} role="button" className="fd-point" aria-label={`${shortDay(l[i].day)}, ${m.say(l[i].n)}. See the records`} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); b.show(b.now, l[i].day, l[i].day); } }} onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)} onClick={() => { setAt(i); b.show(b.now, l[i].day, l[i].day); }} />{(l.length - 1 - i) % every === 0 && <text x={x} y={154} textAnchor="middle">{Number(l[i].day.slice(8))}</text>}</g>)}</svg></>}
    <div className="fd-between"><small>{m.from}, through {b.q.data ? monthDay(b.q.data.through) : "yesterday"}. {b.now === "money" ? money ? `Last updated ${dayWord(money.date, f.today)} at ${clock(money.minutes)}.` : "The last update time isn’t known." : read ? `Read at ${clock(read.minutes)}.` : ""}</small><button className="fd-text" onClick={() => b.open(b.now, b.span)}>Open the records</button></div></section>;
}
