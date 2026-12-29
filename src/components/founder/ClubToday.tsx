import { useState } from "react";
import { Link } from "react-router-dom";
import type { RecordKey } from "@/lib/founderRecords";
import type { Founder } from "@/hooks/useFounder";
import type { Team } from "@/hooks/useFounderAgents";
import { clock, plural, toMinutes, WEEKDAYS, weekdayOf } from "@/lib/founder";
import type { DayMark } from "@/lib/founderAgents";
import { cap, Section, type Editing } from "./bits";

type Mark = DayMark & { open?: () => void; to?: string };
type Records = (k: RecordKey) => void;
/** Overlapping things sit on separate rows so none hides another. */
export function inRows<T extends { start: number; end: number }>(l: T[]): T[][] {
  const rows: T[][] = [];
  for (const x of [...l].sort((a, b) => a.start - b.start)) (rows.find((r) => r[r.length - 1].end <= x.start) ?? (rows.push([]), rows[rows.length - 1])).push(x);
  return rows;
}

/** How many people are booked in at each ten minutes: everyone in a class, and one for each spa or training visit. */
export function crowd(l: DayMark[], from: number, to: number) {
  return Array.from({ length: Math.floor((to - from) / 10) + 1 }, (_, i) => from + i * 10).map((m) => ({ m, n: l.filter((x) => x.start <= m && x.end > m).reduce((s, x) => s + (x.booked ?? 1), 0) }));
}
/** How the building fills across the day, with now marked on it. */
export function ClubPulse({ f, team, records }: { f: Founder; team: Team; records: Records }) {
  const { club } = team, now = f.data.now.minutes, l = [...(club.classes ?? []), ...(club.spa ?? []), ...(club.training ?? [])];
  if (!l.length) return <section className="fd-panel"><h2>The club today</h2><p>{club.problem ? "Today’s bookings didn’t load." : "Nothing is booked at the club today."}</p></section>;
  const from = Math.floor(Math.min(...l.map((x) => x.start)) / 60) * 60, to = Math.min(1440, Math.ceil(Math.max(...l.map((x) => x.end)) / 60) * 60), p = crowd(l, from, to), most = Math.max(1, ...p.map((x) => x.n)), top = p.find((x) => x.n === most) ?? p[0];
  const x = (m: number) => ((m - from) / (to - from)) * 300, y = (n: number) => 84 - (n / most) * 74, soft = p.map((_, i) => { let s = 0, w = 0; p.forEach((q, j) => { const k = Math.exp(-((i - j) ** 2) / 8); s += q.n * k; w += k; }); return s / w; });
  const line = soft.map((n, i) => { if (!i) return `M0 ${y(n)}`; const mid = (x(p[i - 1].m) + x(p[i].m)) / 2; return `C${mid} ${y(soft[i - 1])} ${mid} ${y(n)} ${x(p[i].m)} ${y(n)}`; }).join(""), here = now >= from && now <= to, booked = l.reduce((n, q) => n + (q.booked ?? 1), 0), at = Math.min(p.length - 1, Math.max(0, Math.round((now - from) / 10)));
  return <section className="fd-panel fd-pulse"><div className="fd-between"><h2>The club today</h2>{club.checkedIn != null && <button className="fd-text" onClick={() => records("visits")}>{plural(club.checkedIn, "check-in")} so far</button>}</div>
    <button className="fd-text fd-figure" title="See the records" onClick={() => records("booked")}><b>{booked}</b> booked in</button>
    <div className="fd-curve"><svg viewBox="0 0 300 86" preserveAspectRatio="none" role="img" aria-label={`Busiest at ${clock(top.m)} with ${plural(most, "person", "people")}`}><defs><linearGradient id="fd-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--spark)" stopOpacity=".5" /><stop offset="1" stopColor="var(--spark)" stopOpacity="0" /></linearGradient></defs><path d={`${line}L300 86L0 86Z`} fill="url(#fd-fill)" /><path d={line} className="fd-curve-line" /></svg>
      {here && <i style={{ left: `${x(now) / 3}%`, top: `${(y(soft[at]) / 86) * 100}%` }} />}</div>
    <div className="fd-between"><small>{clock(from)}</small><small>Busiest at {clock(top.m)}, {plural(most, "person", "people")}</small><small>{clock(to)}</small></div></section>;
}

/** The whole day on one line of time, with a marker for now. Choose anything to read about it. */
export function ClubToday({ f, team, records, onEdit, toCalendar, toEvent }: { f: Founder; team: Team; records: Records; onEdit: (e: Editing) => void; toCalendar: () => void; toEvent: (key: string) => void }) {
  const [picked, setPicked] = useState<string | null>(null), { club } = team, now = f.data.now.minutes, own: Mark[] = [], loose: string[] = [];
  for (const e of f.data.events.filter((x) => x.date === f.today)) { if (e.start != null) own.push({ id: e.key, start: e.start, end: e.start + e.minutes, title: e.title, detail: e.place ?? "Club event", open: () => toEvent(e.key) }); else loose.push(e.title); }
  for (const x of f.data.mine.filter((t) => t.kind === "task" && t.item_date === f.today && !t.done_at)) { const s = toMinutes(x.start_time); if (s != null) own.push({ id: x.id, start: s, end: s + (x.minutes ?? 30), title: x.title, detail: "On your list", open: () => onEdit({ table: "mine", item: x }) }); else loose.push(x.title); }
  for (const x of f.data.shared.filter((t) => t.kind === "task" && t.assigned === f.side && t.item_date === f.today && !t.done_at)) { const s = toMinutes(x.start_time); if (s != null) own.push({ id: x.id, start: s, end: s + (x.minutes ?? 30), title: x.title, detail: x.urgent ? "Urgent" : "On your shared list", open: () => onEdit({ table: "shared", item: x }) }); else loose.push(x.title); }
  const lanes = ([["You", "you", own], ["Classes", "classes", club.classes?.map((x) => ({ ...x, to: `/admin/class-roster/${x.id}` })) ?? null], ["Spa", "spa", club.spa?.map((x) => ({ ...x, to: `/admin/appointments?date=${f.today}&open=${x.id}` })) ?? null], ["Training", "training", club.training?.map((x) => ({ ...x, to: `/admin/pt/schedule?date=${f.today}&open=${x.id}` })) ?? null]] as [string, string, Mark[] | null][]).filter(([, k, l]) => k === "you" || (l && l.length));
  const all = lanes.flatMap(([, , l]) => l ?? []), from = Math.floor(Math.min(8 * 60, ...all.map((x) => x.start)) / 60) * 60, to = Math.min(1440, Math.ceil(Math.max(19 * 60, ...all.map((x) => x.end)) / 60) * 60), at = (m: number) => `${((m - from) / (to - from)) * 100}%`;
  const hours = Array.from({ length: Math.floor((to - from) / 120) + 1 }, (_, i) => from + i * 120).filter((h) => h < to), sel = all.find((x) => x.id === picked);
  const facts = ([["classes", club.classes && plural(club.classes.reduce((n, x) => n + (x.booked ?? 0), 0), "class booking")], ["spa", club.spa && plural(club.spa.length, "spa appointment")], ["training", club.training && plural(club.training.length, "training session")], ["visits", club.checkedIn != null && `${plural(club.checkedIn, "check-in")} so far`]] as [RecordKey, string | null | false][]).filter(([, s]) => s);
  return <Section title="Today, hour by hour" action={<button className="fd-text" onClick={toCalendar}>Open the calendar</button>}>
    {facts.length > 0 && <div className="fd-factline">{facts.map(([k, s]) => <button key={k} className="fd-text" onClick={() => records(k)}>{s}</button>)}</div>}
    {club.problem && <p role="alert">Some of today’s bookings didn’t load. <button className="fd-text" onClick={club.retry}>Try again</button></p>}
    <div className="fd-rail" tabIndex={0} role="region" aria-label="Today, hour by hour"><div className="fd-rail-in"><div className="fd-hours" aria-hidden="true">{hours.map((h) => <span key={h} style={{ left: at(h) }}>{clock(h)}</span>)}</div>
      {lanes.map(([name, k, l]) => <div className="fd-lane" data-lane={k} key={k}><b>{name}</b><div>{inRows(l ?? []).map((row, i) => <div className="fd-lane-row" key={i}>{row.map((x) => <button key={x.id} title={x.title} aria-pressed={picked === x.id} data-past={x.end < now || undefined} style={{ left: at(x.start), width: `calc(${((x.end - x.start) / (to - from)) * 100}% - 3px)` }} aria-label={`${clock(x.start)}, ${x.title}`} onClick={() => setPicked(picked === x.id ? null : x.id)}>{x.spots != null && <i style={{ width: `${Math.min(100, ((x.booked ?? 0) / Math.max(1, x.spots)) * 100)}%` }} />}<span>{x.title}</span></button>)}</div>)}{!l?.length && <p>Nothing with a time today.</p>}{now >= from && now <= to && <u className="fd-nowmark" style={{ left: at(now) }} />}</div></div>)}</div></div>
    <p className="fd-picked" aria-live="polite">{sel ? <><strong>{sel.title}</strong> {clock(sel.start)} to {clock(sel.end)}. {sel.spots != null ? `${cap(sel.detail)}. ${sel.booked} of ${sel.spots} places booked.` : `${sel.detail}.`} {sel.open ? <button className="fd-text" onClick={sel.open}>Open it</button> : sel.to && <Link className="fd-text" to={sel.to}>Open it</Link>}</> : loose.length ? `Any time today: ${loose.slice(0, 4).join(", ")}${loose.length > 4 ? ` and ${loose.length - 4} more` : ""}.` : "Choose anything above to see more."}</p>
  </Section>;
}

/** Class places booked each day, against how many there are. */
export function WeekBars({ f, team, records }: { f: Founder; team: Team; records?: (day: string) => void }) {
  const week = team.club.week, most = Math.max(1, ...(week ?? []).map((d) => d.spots));
  if (!week?.some((d) => d.classes)) return null;
  return <Section title="How classes are filling"><div className="fd-weekbars" role="list" aria-label="Class bookings for the next seven days">{week.map((d) => <div role="listitem" key={d.date} aria-label={`${WEEKDAYS[weekdayOf(d.date)]}: ${d.booked} of ${d.spots} places booked`}><div style={{ height: `${(d.spots / most) * 100}%` }}><i style={{ height: `${d.spots ? (d.booked / d.spots) * 100 : 0}%` }} /></div>{records ? <button className="fd-text" title="See the classes" onClick={() => records(d.date)}><b>{d.booked}</b></button> : <b>{d.booked}</b>}<small>{d.date === f.today ? "Today" : WEEKDAYS[weekdayOf(d.date)].slice(0, 3)}</small></div>)}<p>Class places booked each day this week, against how many there are.</p></div></Section>;
}
