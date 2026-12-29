import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { Founder } from "@/hooks/useFounder";
import { useFigures } from "@/hooks/useOffice";
import { useRecords } from "@/hooks/useFounderRecords";
import { addDays, clock, dayWord, detroitParts, longDay, monthDay } from "@/lib/founder";
import { METRICS, type MetricKey } from "@/lib/founderOffice";
import { agrees, dollars, findRecords, recordPage, RECORDS, recordTotal, type RecordKey, type RecordRow } from "@/lib/founderRecords";
import { cap, Sheet } from "./bits";

export type Ask = { what: RecordKey; from: string; to: string; find?: string };
const STEP = 100;
/** The exact records a number was made from. It opens over the dashboard, so nothing underneath loses its place. */
export function RecordsPanel({ f, ask, set, onClose }: { f: Founder; ask: Ask; set: (a: Ask) => void; onClose: () => void }) {
  const { what, from, to } = ask, r = RECORDS[what], q = useRecords(what, from, to), figures = useFigures(f), [more, setMore] = useState(STEP), text = ask.find ?? "";
  const found = useMemo(() => findRecords(q.data?.rows ?? [], text), [q.data, text]), days = useMemo(() => { const m = new Map<string, RecordRow[]>(); for (const x of found.slice(0, more)) { const k = x.day ?? ""; m.set(k, [...(m.get(k) ?? []), x]); } return [...m]; }, [found, more]);
  const same = q.data && what in METRICS && figures.data ? agrees(what as MetricKey, q.data, figures.data.days) : null, read = q.data ? detroitParts(q.data.read_at) : null;
  const spans: [string, string, string][] = [["Today", f.today, f.today], ["Yesterday", addDays(f.today, -1), addDays(f.today, -1)], ["Last 7 days", addDays(f.today, -7), addDays(f.today, -1)], ["Last 28 days", addDays(f.today, -28), addDays(f.today, -1)]];
  const when = !r.dated ? "Right now" : from === to ? cap(dayWord(from, f.today)) : `${monthDay(from)} to ${monthDay(to)}`;
  const line = (x: RecordRow) => <><span><strong>{x.title || "No name"}</strong><small>{[x.start != null && clock(x.start), x.who, x.places != null ? `${x.n} of ${x.places} booked` : null, x.detail, x.state].filter(Boolean).join(", ")}</small></span>{x.cents != null && <b>{dollars(x.cents)}</b>}{x.link && <i aria-hidden="true">›</i>}</>;
  return <Sheet title={r.name} about={when} onClose={onClose}><div className="fd-records">
    {r.dated && <><div className="fd-tabs" role="group" aria-label="Which days">{spans.map(([n, a, b]) => <button key={n} className="fd-btn" aria-pressed={a === from && b === to} onClick={() => { set({ ...ask, from: a, to: b }); setMore(STEP); }}>{n}</button>)}</div>
      <div className="fd-fields"><label>From<input type="date" value={from} max={to} onChange={(e) => e.target.value && e.target.value <= to && set({ ...ask, from: e.target.value })} /></label><label>To<input type="date" value={to} min={from} onChange={(e) => e.target.value && e.target.value >= from && set({ ...ask, to: e.target.value })} /></label></div></>}
    {q.isLoading ? <p role="status">Reading the records.</p> : q.isError ? <p role="alert">These records didn’t load. <button className="fd-btn" onClick={() => void q.refetch()}>Try again</button></p> : q.data && <>
      <p className="fd-total" aria-live="polite">{recordTotal(q.data)}</p>
      {same === false && <p className="fd-warn" role="note">This list is newer than the number on your dashboard, so they differ. <button className="fd-btn" onClick={() => void figures.refetch()}>Refresh the number</button></p>}
      {what === "money" && <small>Without sales tax, card fees, tips or gift card sales. Refunds are taken out on the day they were given.</small>}
      {what === "booked" && <small>Class places, spa appointments and training sessions together.</small>}
      {q.data.count > 5 && <input type="search" aria-label="Find in this list" placeholder="Find a name or a word" value={text} onChange={(e) => { set({ ...ask, find: e.target.value }); setMore(STEP); }} />}
      {text.trim() && <small role="status">{found.length} of {q.data.rows.length} match.</small>}
      {!q.data.count && <p>There is nothing recorded for {r.dated ? "these days" : "this right now"}.</p>}
      {days.map(([d, l]) => <section key={d}>{d && (r.dated ? <h3>{longDay(d)}</h3> : null)}<ul className="fd-rows">{l.map((x) => <li key={x.id}>{x.link ? <Link to={x.link}>{line(x)}</Link> : <div>{line(x)}</div>}</li>)}</ul></section>)}
      {found.length > more && <button className="fd-btn" onClick={() => setMore(more + STEP)}>Show {Math.min(STEP, found.length - more)} more</button>}
      {q.data.count > q.data.rows.length && <p>Only the latest {q.data.rows.length.toLocaleString("en-US")} are listed. The total counts all {q.data.count.toLocaleString("en-US")}. Choose fewer days to see the rest.</p>}
      <div className="fd-row"><Link className="fd-button" to={recordPage(what, from, to)}>Open {r.open[0] === "T" && r.open.startsWith("The ") ? `the ${r.open.slice(4)}` : r.open}</Link>{read && <small>Read {dayWord(read.date, f.today)} at {clock(read.minutes)}.</small>}</div></>}
  </div></Sheet>;
}
