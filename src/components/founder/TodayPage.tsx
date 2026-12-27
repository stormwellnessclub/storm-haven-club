import { useState } from "react";
import { useClubClasses, type Founder } from "@/hooks/useFounder";
import { useEventNumbers } from "@/hooks/useEventNumbers";
import { clock, dayWord, eventFigures, eventState, plural, readQuick, toMinutes, toTime, type PageKey } from "@/lib/founder";
import { cap, Section, type Editing } from "./bits";

type Go = (page: PageKey, event?: string) => void;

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

export function NextEvents({ f, go, n = 3 }: { f: Founder; go: Go; n?: number }) {
  const list = f.data.events.filter((e) => e.date >= f.today).slice(0, n), numbers = useEventNumbers(f).data ?? {};
  return <Section title="Next at the club" action={<button className="fd-text" onClick={() => go("events")}>All events</button>}><div className="fd-next">{list.map((e) => {
    const s = eventState(f.data.shared, e, f.today), hot = s.urgent.length > 0 || (s.late.length > 0 && s.days <= 3);
    const now = numbers[e.key] ? eventFigures(e, numbers[e.key]).slice(0, 2).map((x) => `${x.n} ${x.label}`).join(", ") : "";
    return <button key={e.key} data-hot={hot || undefined} onClick={() => go("events", e.key)}><b>{s.days === 0 ? "Today" : plural(s.days, "day")}</b><span><strong>{e.title}</strong><small>{cap(dayWord(e.date, f.today))}{e.start != null ? ` at ${clock(e.start)}` : ""}. {now && `${now}. `}{s.urgent.length ? plural(s.urgent.length, "urgent step") : s.steps.length ? `${s.done} of ${s.steps.length} steps done` : "No list yet"}</small><i><u style={{ width: s.steps.length ? `${(s.done / s.steps.length) * 100}%` : 0 }} /></i></span></button>;
  })}</div>{!list.length && <p>No club events are coming up.</p>}</Section>;
}
