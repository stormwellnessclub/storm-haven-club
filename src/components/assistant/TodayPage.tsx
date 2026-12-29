import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useClubClasses, type Founder } from "@/hooks/useFounder";
import { useSeenCalendar } from "@/hooks/useFounderCalendar";
import type { Threads } from "@/hooks/useOffice";
import { addDays, clock, dayWord, detroitParts, eventState, longDay, plural, toMinutes, WEEKDAYS, weekdayOf, type ClubEvent, type SharedItem } from "@/lib/founder";
import { canWork, ideaFrom, partOfDay, priorities, recapText, whenText, type Idea } from "@/lib/executive";
import { Drawer } from "./Drawer";
import { Silk } from "./Silk";
import { NewTask } from "./NewTask";
import { TaskRow } from "./TaskRow";
import { WorkDrawer } from "./WorkDrawer";

type Open = { kind: "work"; id: string } | { kind: "event"; key: string } | { kind: "idea"; idea: Idea } | { kind: "recap" } | { kind: "storm" } | { kind: "add" };
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

/** A box to read over, change and send. The words stay if sending fails. */
function Compose({ label, start, button, send, rows = 12 }: { label: string; start: string; button: string; rows?: number; send: (words: string) => Promise<unknown> }) {
  const [words, setWords] = useState(start), [busy, setBusy] = useState(false);
  return <form onSubmit={(e) => { e.preventDefault(); if (!words.trim()) return; setBusy(true); send(words.trim()).catch(() => undefined).finally(() => setBusy(false)); }}>
    <label className="ea-field">{label}<textarea rows={rows} maxLength={8000} value={words} onChange={(e) => setWords(e.target.value)} /></label>
    <button className="ea-cta" disabled={busy || !words.trim()}>{busy ? "Sending" : button}</button></form>;
}

export function TodayPage({ f, threads, still, adding, onAdded, toWork, toCalendar }: { f: Founder; threads: Threads; still: boolean; adding: boolean; onAdded: () => void; toWork: () => void; toCalendar: () => void }) {
  const [open, setOpen] = useState<Open | null>(null), [day, setDay] = useState(f.today);
  const { data, today, act } = f, now = data.now, close = () => { setOpen(null); if (adding) onAdded(); };
  const classes = useClubClasses(today, addDays(today, 6)), nowIso = new Date().toISOString();
  const p = priorities(data.shared, today, nowIso), first = p.open[0], shown = [...p.open.slice(0, 4), ...p.finished.slice(0, Math.max(0, 4 - p.open.length))];
  const writes = f.may("messages"), adds = f.may("tasks"), sees = f.may("calendar", "view"), storm = useSeenCalendar(today, addDays(today, 6), sees);
  const idea = useMemo(() => (!adds || classes.isLoading ? null : ideaFrom(classes.data ?? [], data.events, now)), [adds, classes.isLoading, classes.data, data.events, now]);

  // What Storm has put in front of the assistant that has not been answered yet.
  const live = data.shared.filter((x) => !x.revoked_at), notes = live.filter((x) => x.kind === "note" && x.created_by === "owner" && !x.done_at);
  const fresh = live.filter((x) => x.kind !== "note" && !x.done_at && (threads.unseen(x.id) > 0 || (x.assigned === "assistant" && x.created_by === "owner" && (x.stage ?? "shared") === "shared") || x.stage === "returned"));
  const waiting = fresh.length + notes.length;

  const event = data.events.find((e) => e.date >= today), state = event && eventState(data.shared, event, today);
  const agenda = [
    ...data.events.filter((e) => e.date === day).map((e) => ({ key: e.key, at: e.start, title: e.title, from: e.place ? `Club event, ${e.place}` : "Club event", open: () => setOpen({ kind: "event", key: e.key }) })),
    ...live.filter((x) => x.kind === "task" && x.item_date === day && x.start_time && !x.done_at).map((x) => ({ key: x.id, at: toMinutes(x.start_time), title: x.title, from: x.assigned === "assistant" ? "My schedule" : "Shared by Storm", open: () => setOpen({ kind: "work", id: x.id }) })),
    ...(storm.data?.entries ?? []).filter((x) => x.day === day).map((x, i) => ({ key: `storm${i}`, at: x.start, title: x.title, from: x.level === "busy" ? "Storm is not free" : "Storm’s calendar", open: toCalendar })),
    ...(storm.data?.times ?? []).filter((x) => x.day === day).map((x) => ({ key: x.id, at: x.start, title: `Open to ask for, until ${clock(x.end)}`, from: x.note ?? "Storm shared this time", open: toCalendar })),
  ].sort((a, b) => (a.at ?? -1) - (b.at ?? -1));
  const dayClasses = (sees ? classes.data ?? [] : []).filter((c) => c.date === day);

  const row = (x: SharedItem) => <TaskRow key={x.id} f={f} x={x} threads={threads} open={() => setOpen({ kind: "work", id: x.id })} />;

  const share = async (o: Partial<SharedItem>, said: string) => { await act.addShared([o]); toast(said); setOpen(null); };
  const drawer = () => {
    if (adding) return <NewTask f={f} onClose={close} />;
    if (!open) return null;
    if (open.kind === "work") { const x = data.shared.find((s) => s.id === open.id); return x && !x.revoked_at ? <WorkDrawer key={x.id} f={f} x={x} threads={threads} onClose={close} /> : <Drawer title="No longer shared" about="Storm has taken this one back." onClose={close}>{null}</Drawer>; }
    if (open.kind === "event") { const e = data.events.find((v) => v.key === open.key); return e ? <EventDrawer f={f} e={e} onClose={close} work={(id) => setOpen({ kind: "work", id })} /> : null; }
    if (open.kind === "idea") return <Drawer title={open.idea.title} about={open.idea.about} onClose={close}>
      <Compose label="Make it yours" start={open.idea.draft} button="Send to Storm for review" send={(note) => share({ title: `Idea: ${open.idea.title.replace(/\.$/, "")}`.slice(0, 300), note, item_date: today, assigned: "assistant", stage: "review" }, "Storm can review it now")} />
      <p className="ea-hint">Does it show one specific moment at Storm? Check permission, what is still available and the link. Keep member details out of frame. Nothing is posted from here.</p></Drawer>;
    if (open.kind === "recap") return <Drawer title="Today, for Storm" about="Lead with what Storm can stop thinking about." onClose={close}>
      <Compose label="Read it over before it goes" start={recapText(data.shared, today, nowIso)} rows={16} button="Send the recap" send={(note) => share({ kind: "note", title: `Daily recap, ${longDay(today)}`, note, assigned: "owner" }, "Storm has your recap")} /></Drawer>;
    return <Drawer title="Storm’s office" about={waiting ? "New since you last looked." : "You are caught up."} onClose={close}>
      {notes.map((n) => <div key={n.id} className="ea-card"><small className="ea-cap">Note from Storm, {dayWord(detroitParts(n.created_at).date, today)}</small><p className="ea-words">{n.title}{n.note ? `\n\n${n.note}` : ""}</p><button onClick={() => f.quiet(act.change("shared", [n.id], { done_at: new Date().toISOString() }))}>Got it</button></div>)}
      <ul className="ea-list">{fresh.map(row)}</ul>
      {writes && <section><h3>Write to Storm</h3><Compose key={data.shared.length} label="An update, a question or an offer to take something over" start="" rows={4} button="Send" send={(words) => share(words.length <= 300 ? { kind: "note", title: words, assigned: "owner" } : { kind: "note", title: "A note from your assistant", note: words, assigned: "owner" }, "Sent to Storm")} /></section>}</Drawer>;
  };

  return <>
    <section className="ea-hero"><Silk still={still} />
      <small className="ea-cap">{capital(partOfDay(now.minutes))} briefing</small>
      <h1>Good <i>{partOfDay(now.minutes)}.</i></h1>
      <p>{first ? <>Start with “{first.title}”{first.item_date ? `, ${whenText(first, today).replace(/^./, (c) => c.toLowerCase())}` : ""}. {waiting ? `Storm has ${plural(waiting, "thing")} for you to look at.` : "Nothing new is waiting from Storm."}</> : <>Your priorities are complete. {waiting ? `Storm has ${plural(waiting, "thing")} for you to look at.` : "Prepare a short update for Storm."}</>}</p>
      <div className="ea-actions"><button className="ea-cta" onClick={() => setOpen(first ? { kind: "work", id: first.id } : { kind: "recap" })} hidden={!first && !writes}>{first ? "Walk me through it" : "Prepare recap"} →</button><button onClick={() => setOpen({ kind: "storm" })}>Storm’s office{waiting ? ` (${waiting})` : ""} ↗</button></div>
      <div className="ea-dial"><b>{p.done} / {p.total}</b><small className="ea-cap">Completed today</small></div></section>

    <div className="ea-grid">
      <section className="ea-card"><div className="ea-flex"><h2>My priorities</h2><button className="ea-link" onClick={toWork}>All my work ↗</button></div>
        {shown.length ? <ul className="ea-list">{shown.map(row)}</ul> : <p>Nothing is open. When Storm shares something, it appears here by itself.</p>}
        {writes && first && p.done > 0 && <button className="ea-link ea-after" onClick={() => setOpen({ kind: "recap" })}>Prepare today’s recap ↗</button>}</section>
      <section className="ea-card"><div className="ea-flex"><h2>On the calendar</h2><span className="ea-dim">{capital(dayWord(day, today))}</span></div>
        <div className="ea-days" role="group" aria-label="Choose a day">{Array.from({ length: 7 }, (_, i) => addDays(today, i)).map((d) => <button key={d} aria-pressed={d === day} aria-label={longDay(d)} onClick={() => setDay(d)}><span>{WEEKDAYS[weekdayOf(d)].slice(0, 3)}</span>{Number(d.slice(8))}</button>)}</div>
        <ul className="ea-list">
          {dayClasses.length > 0 && <li className="ea-line"><time>All day</time><div><b>{plural(dayClasses.length, "class", "classes")} at the club</b><span className="ea-dim">From {clock(dayClasses[0].start)} until {clock(Math.max(...dayClasses.map((c) => c.end)))}</span></div></li>}
          {agenda.map((a) => <li key={a.key} className="ea-line"><time>{a.at == null ? "All day" : clock(a.at)}</time><button className="ea-open" onClick={a.open}><b>{a.title}</b><span className="ea-dim">{a.from}</span></button></li>)}</ul>
        {classes.isError && <p role="alert">The class schedule didn’t load. <button className="ea-link" onClick={() => void classes.refetch()}>Try again</button></p>}
        {storm.isError ? <p role="alert">Storm’s calendar didn’t load. <button className="ea-link" onClick={() => void storm.refetch()}>Try again</button></p> : !agenda.length && <p className="ea-dim">Nothing is shared for this day. That does not mean Storm is free.</p>}{sees && <button className="ea-link ea-after" onClick={toCalendar}>Open the calendar ↗</button>}</section>
    </div>

    <div className="ea-grid">
      {idea && <section className="ea-card ea-glow"><small className="ea-cap">Beyond the brief</small><h2>{idea.title}</h2><p>{idea.about}</p><button onClick={() => setOpen({ kind: "idea", idea })}>Develop the idea →</button></section>}
      {event && state && <section className="ea-card"><small className="ea-cap">Coming up, {dayWord(event.date, today)}</small><h2>{event.title}</h2>
        {state.steps.length > 0 && <div className="ea-progress" role="progressbar" aria-label="Steps done" aria-valuemin={0} aria-valuemax={state.steps.length} aria-valuenow={state.done}><i style={{ width: `${(100 * state.done) / state.steps.length}%` }} /></div>}
        <p>{state.steps.length ? `${state.done} of ${state.steps.length} steps done.${state.late.length ? ` ${plural(state.late.length, "step")} late.` : ""}` : "No preparation list yet."}</p><button onClick={() => setOpen({ kind: "event", key: event.key })}>Open event plan ↗</button></section>}
    </div>
    {drawer()}
  </>;
}

function EventDrawer({ f, e, work, onClose }: { f: Founder; e: ClubEvent; work: (id: string) => void; onClose: () => void }) {
  const s = eventState(f.data.shared, e, f.today), [busy, setBusy] = useState(false);
  return <Drawer title={e.title} about={`${longDay(e.date)}${e.start == null ? "" : ` at ${clock(e.start)}`}${e.place ? `, ${e.place}` : ""}.`} onClose={onClose}>
    {s.steps.length ? <><p>{s.done} of {s.steps.length} steps done.</p><ul className="ea-steps">{s.steps.map((x) => <li key={x.id}>
      <label><input type="checkbox" checked={!!x.done_at} disabled={!canWork(x) || !f.may("events")} onChange={() => f.quiet(f.act.change("shared", [x.id], { done_at: x.done_at ? null : new Date().toISOString() }))} /><span data-done={!!x.done_at || undefined}>{x.title}<span className="ea-dim">{x.assigned === "owner" ? "Storm has this. " : ""}{whenText(x, f.today)}</span></span></label>
      <button className="ea-link" aria-label={`Open ${x.title}`} onClick={() => work(x.id)}>Guide ↗</button></li>)}</ul></>
      : !f.may("events") ? <p>There is no list for this one yet.</p> : <><p>There is no list for this one yet. Start with the usual steps and dates, and change what does not fit.</p><button className="ea-cta" disabled={busy} onClick={() => { setBusy(true); void f.act.startList(e).finally(() => setBusy(false)); }}>Start the list</button></>}
  </Drawer>;
}
