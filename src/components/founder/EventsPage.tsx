import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { Founder } from "@/hooks/useFounder";
import { useKept } from "@/hooks/useKept";
import { useEventNumbers } from "@/hooks/useEventNumbers";
import { addDays, clock, dayWord, eventFigures, eventState, isLate, longDay, plural, type ClubEvent, type EventNumbers, type SharedItem, type Side } from "@/lib/founder";
import { cap, dueText, PageHead, Tick, Who, who, type Editing } from "./bits";

function AddStep({ f, e }: { f: Founder; e: ClubEvent }) {
  const [title, setTitle] = useState(""), [assigned, setAssigned] = useState<Side>("assistant"), [date, setDate] = useState(""), [urgent, setUrgent] = useState(false), box = useRef<HTMLInputElement>(null);
  const add = async (ev: React.FormEvent) => { ev.preventDefault(); if (!title.trim()) return; try { await f.act.addShared([{ kind: "event", event_key: e.key, title: title.trim(), assigned, item_date: date || null, urgent }]); setTitle(""); setDate(""); setUrgent(false); box.current?.focus(); } catch { /* the words stay in the box */ } };
  return <form className="fd-step-add" onSubmit={add}><input ref={box} required value={title} onChange={(x) => setTitle(x.target.value)} aria-label={`Add something to finish for ${e.title}`} placeholder="Add something to finish" maxLength={300} />
    <select aria-label="Who has it" value={assigned} onChange={(x) => setAssigned(x.target.value as Side)}><option value="assistant">{Who(f, "assistant")}</option><option value="owner">{Who(f, "owner")}</option></select>
    <input type="date" aria-label="Finish by" value={date} onChange={(x) => setDate(x.target.value)} /><label className="fd-check"><input type="checkbox" checked={urgent} onChange={(x) => setUrgent(x.target.checked)} />Urgent</label><button className="fd-go">Add</button></form>;
}

function Steps({ f, e, onEdit }: { f: Founder; e: ClubEvent; onEdit: (x: Editing) => void }) {
  const s = eventState(f.data.shared, e, f.today);
  const row = (x: SharedItem) => <li key={x.id} className="fd-item" data-done={!!x.done_at || undefined} data-hot={(x.urgent && !x.done_at) || undefined}>
    <Tick done={!!x.done_at} label={x.title} onClick={() => f.quiet(f.act.change("shared", [x.id], { done_at: x.done_at ? null : new Date().toISOString() }))} />
    <button className="fd-open" onClick={() => onEdit({ table: "shared", item: x })}><strong>{x.title}</strong><small>{x.done_at ? `Finished${x.done_by ? ` by ${who(f, x.done_by)}` : ""}` : dueText(x, f.today)}{!x.done_at && x.note ? `. ${x.note}` : ""}</small></button>
    {!x.done_at && <div className="fd-row"><button onClick={() => void f.act.changeWithUndo("shared", x, { assigned: x.assigned === "owner" ? "assistant" : "owner" }, `Passed to ${who(f, x.assigned === "owner" ? "assistant" : "owner")}`)} aria-label={`${Who(f, x.assigned)} has this. Pass it over`}>{Who(f, x.assigned)}</button><button className="fd-urgent" aria-pressed={x.urgent} onClick={() => f.quiet(f.act.change("shared", [x.id], { urgent: !x.urgent }))}>Urgent</button></div>}</li>;
  return <div className="fd-steps"><AddStep f={f} e={e} />{s.steps.length ? <ul className="fd-items">{s.steps.map(row)}</ul> : <div className="fd-row"><button className="fd-go" onClick={() => void f.act.startList(e)}>Start with the usual steps</button></div>}</div>;
}

/** Names are read for the owner only and shown only when asked for. */
function People({ p }: { p: NonNullable<EventNumbers["people"]> }) {
  const [on, setOn] = useState(false), groups = ([["Going", p.going], ["No answer yet", p.waiting], ["Can’t make it", p.cannot]] as [string, string[]][]).filter(([, l]) => l.length);
  if (!groups.length) return null;
  return <><button className="fd-text" aria-expanded={on} onClick={() => setOn(!on)}>{on ? "Hide names" : "See who"}</button>{on && <div className="fd-people">{groups.map(([t, l]) => <div key={t}><strong>{t}</strong><p>{l.join(", ")}</p></div>)}</div>}</>;
}

/** What the Events portal knows right now: replies, places, the book and the vote. */
function Now({ f, e, n }: { f: Founder; e: ClubEvent; n: EventNumbers }) {
  const figures = eventFigures(e, n), v = n.vote, open = (d?: string | null) => !!d && d >= f.today;
  const lines = [n.book && `Reading ${n.book}.`, v && (v.total ? `Book vote: ${v.title ? `${v.title} leads with ${v.votes} of ${plural(v.total, "vote")}` : `tied, ${plural(v.total, "vote")} so far`}.` : "Book vote: no votes yet."), v && open(v.closes) && `Voting closes ${dayWord(v.closes, f.today)}.`, open(e.replyBy) && `Replies close ${dayWord(e.replyBy!, f.today)}.`].filter(Boolean);
  if (!figures.length && !lines.length) return null;
  return <div className="fd-now">{figures.length > 0 && <ul>{figures.map((x) => <li key={x.label}>{f.owner && e.link ? <Link to={e.link}><b>{x.n}</b> {x.label}</Link> : <><b>{x.n}</b> {x.label}</>}</li>)}</ul>}{lines.length > 0 && <p>{lines.join(" ")}</p>}{f.owner && n.people && <People p={n.people} />}</div>;
}

export function EventsPage({ f, onEdit, focus }: { f: Founder; onEdit: (e: Editing) => void; focus?: string }) {
  const list = f.data.events.filter((e) => e.date >= addDays(f.today, -1)), [open, setOpen] = useKept<string | null>("event", focus ?? list[0]?.key ?? null), ref = useRef<HTMLElement>(null), numbers = useEventNumbers(f);
  useEffect(() => { if (focus) { setOpen(focus); requestAnimationFrame(() => ref.current?.scrollIntoView({ block: "start" })); } }, [focus]);
  return <div className="fd-page fd-narrow"><PageHead title="Events" action={<button className="fd-go" onClick={() => onEdit({ table: "shared", item: { title: "", kind: "event", item_date: addDays(f.today, 7) } })}>Add an event</button>}>{f.owner ? "You and your assistant" : "You and the owner"} share these lists. What one of you adds, finishes or marks urgent shows for the other right away.</PageHead>
    {f.clubError && <p role="alert">Club events didn’t load. <button className="fd-text" onClick={f.retry}>Try again</button></p>}
    {numbers.isError && <p role="alert">Replies and ticket counts didn’t load. <button className="fd-text" onClick={() => void numbers.refetch()}>Try again</button></p>}
    {!list.length && !f.clubError && <p>No events are coming up. Add one here, or publish one in the Events portal and it appears by itself.</p>}
    <div className="fd-events">{list.map((e) => {
      const s = eventState(f.data.shared, e, f.today), on = open === e.key, hot = s.urgent.length > 0 || (s.days <= 3 && s.open.some((x) => isLate(x, f.today))), own = e.source === "own" ? f.data.shared.find((x) => `own:${x.id}` === e.key) : null;
      return <article key={e.key} ref={e.key === focus ? ref : undefined} className="fd-event" data-hot={hot || undefined}><div className="fd-count"><b>{s.days < 0 ? "Done" : s.days === 0 ? "Today" : s.days}</b>{s.days > 0 && <span>{s.days === 1 ? "day to go" : "days to go"}</span>}</div>
        <div className="fd-event-main"><h2>{e.title}</h2><p>{s.days < 7 ? cap(dayWord(e.date, f.today)) : longDay(e.date)}{e.start != null ? ` at ${clock(e.start)}` : ""}{e.place ? `, ${e.place}` : ""}</p>
          {numbers.data?.[e.key] && <Now f={f} e={e} n={numbers.data[e.key]} />}
          {s.steps.length > 0 && <div className="fd-bar" role="img" aria-label={`${s.done} of ${s.steps.length} finished`}><i style={{ width: `${(s.done / s.steps.length) * 100}%` }} /></div>}
          <div className="fd-row"><button aria-expanded={on} onClick={() => setOpen(on ? null : e.key)}>{on ? "Close the list" : s.steps.length ? `Open the list, ${s.done} of ${s.steps.length} done` : "Start a list"}</button>{s.urgent.length > 0 && <strong className="fd-flag">{s.urgent.length} urgent</strong>}{s.late.length > 0 && <span>{plural(s.late.length, "step")} past the date</span>}{own && <button className="fd-text" onClick={() => onEdit({ table: "shared", item: own })}>Change the event</button>}{f.owner && e.link && <Link className="fd-text" to={e.link}>Open in admin</Link>}</div>
          {on && <Steps f={f} e={e} onEdit={onEdit} />}</div></article>;
    })}</div></div>;
}
