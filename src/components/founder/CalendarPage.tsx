import { useState } from "react";
import { useClubClasses, type Founder } from "@/hooks/useFounder";
import { addDays, clock, longDay, monthDay, myTasks, plural, shortDay, toMinutes, weekStart, WEEKDAYS, weekdayOf, type PageKey } from "@/lib/founder";
import { PageHead, type Editing } from "./bits";

export function CalendarPage({ f, onEdit, go }: { f: Founder; onEdit: (e: Editing) => void; go: (p: PageKey, e?: string) => void }) {
  const [start, setStart] = useState(weekStart(f.today)), [open, setOpen] = useState(""), [over, setOver] = useState("");
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i)), end = days[6], classes = useClubClasses(start, end), { data } = f;
  const waiting = f.owner ? myTasks(data.mine).filter((x) => !x.item_date) : data.shared.filter((x) => x.kind === "task" && x.assigned === "assistant" && !x.done_at && !x.item_date);
  const table = f.owner ? "mine" as const : "shared" as const;
  const drop = (date: string, id: string) => { const x = waiting.find((w) => w.id === id); setOver(""); if (x) void f.act.changeWithUndo(table, x, { item_date: date }, `Moved to ${shortDay(date)}`); };
  const add = (item_date: string) => onEdit(f.owner ? { table: "mine", item: { title: "", item_date } } : { table: "shared", item: { title: "", item_date, assigned: "assistant" } });
  return <div className="fd-page"><PageHead title="Calendar" action={<div className="fd-row"><button onClick={() => setStart(addDays(start, -7))} aria-label="Week before">Back</button><button onClick={() => setStart(weekStart(f.today))}>This week</button><button onClick={() => setStart(addDays(start, 7))} aria-label="Week after">Next</button></div>}>{monthDay(start)} to {monthDay(end)}. Classes come straight from the club schedule.</PageHead>
    {classes.isError && <p role="alert">The class schedule didn’t load. <button className="fd-text" onClick={() => classes.refetch()}>Try again</button></p>}
    <div className="fd-week">{days.map((d) => {
      const cl = (classes.data ?? []).filter((c) => c.date === d);
      const items = [
        ...data.events.filter((e) => e.date === d).map((e) => ({ k: e.key, at: e.start, t: e.title, c: "ev", on: () => go("events", e.key) })),
        ...data.mine.filter((x) => x.kind === "task" && x.item_date === d).map((x) => ({ k: x.id, at: toMinutes(x.start_time), t: x.title, c: x.done_at ? "done" : "me", on: () => onEdit({ table: "mine", item: x }) })),
        ...data.shared.filter((x) => x.kind === "task" && x.item_date === d).map((x) => ({ k: x.id, at: toMinutes(x.start_time), t: `${x.assigned === f.side ? "" : f.owner ? "Assistant: " : "The owner: "}${x.title}`, c: x.done_at ? "done" : x.urgent ? "hot" : "sh", on: () => onEdit({ table: "shared", item: x }) })),
        ...(f.owner ? [] : data.busy.filter((b) => b.date === d && !data.events.some((e) => e.date === d && e.start === b.start)).map((b, i) => ({ k: `b${i}`, at: b.start, t: "The owner is busy", c: "off", on: undefined }))),
      ].sort((a, b) => (a.at ?? -1) - (b.at ?? -1));
      return <section key={d} className="fd-day" data-today={d === f.today || undefined} data-over={over === d || undefined} aria-label={longDay(d)}
        onDragOver={(e) => { e.preventDefault(); setOver(d); }} onDragLeave={() => setOver("")} onDrop={(e) => { e.preventDefault(); drop(d, e.dataTransfer.getData("text/plain")); }}>
        <h2><span>{WEEKDAYS[weekdayOf(d)]}</span> {Number(d.slice(8))}</h2>
        {items.map((x) => x.on ? <button key={x.k} className="fd-chip" data-kind={x.c} onClick={x.on}>{x.at != null && <time>{clock(x.at)}</time>}{x.t}</button> : <div key={x.k} className="fd-chip" data-kind={x.c}><time>{clock(x.at!)}</time>{x.t}</div>)}
        {cl.length > 0 && <><button className="fd-chip" data-kind="cl" aria-expanded={open === d} onClick={() => setOpen(open === d ? "" : d)}>{plural(cl.length, "class", "classes")}</button>{open === d && <ul className="fd-daycl">{cl.map((c) => <li key={c.id}><time>{clock(c.start)}</time> {c.name}<small>{c.teacher ? `${c.teacher}, ` : ""}{c.booked} of {c.spots}</small></li>)}</ul>}</>}
        <button className="fd-add" onClick={() => add(d)} aria-label={`Add something on ${longDay(d)}`}>Add</button></section>;
    })}</div>
    {waiting.length > 0 && <section className="fd-section"><h2>Waiting for a day</h2><p>Drag one onto a day, or tap it to choose.</p><div className="fd-tray">{waiting.map((x) => <button key={x.id} draggable onDragStart={(e) => { e.dataTransfer.setData("text/plain", x.id); e.dataTransfer.effectAllowed = "move"; }} onClick={() => onEdit(f.owner ? { table: "mine", item: x } : { table: "shared", item: x })}>{x.title}</button>)}</div></section>}
  </div>;
}
