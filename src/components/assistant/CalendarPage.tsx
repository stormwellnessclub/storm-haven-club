import { useState } from "react";
import { toast } from "sonner";
import { useClubClasses, type Founder } from "@/hooks/useFounder";
import { useAsking, useSeenCalendar } from "@/hooks/useFounderCalendar";
import type { Threads } from "@/hooks/useOffice";
import { addDays, clock, dayWord, longDay, monthDay, plural, toMinutes, toTime, type ClubEvent } from "@/lib/founder";
import type { Proposal, SeenEntry } from "@/lib/founderPrivacy";
import { Drawer } from "./Drawer";
import { WorkDrawer } from "./WorkDrawer";

type Open = { kind: "ask"; day: string; start?: number; entry?: SeenEntry } | { kind: "entry"; entry: SeenEntry } | { kind: "work"; id: string } | { kind: "event"; e: ClubEvent };
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);
const SAID: Record<Proposal["status"], string> = { waiting: "Waiting for Storm", accepted: "Storm said yes", declined: "Storm said no", withdrawn: "You took this back" };

/** Asking for a time, asking to move something, or changing something collaborative. The words stay if it does not go through. */
function TimeForm({ day, start, minutes = 30, title = "", note = "", button, send, untimed, moveOnly }: { day: string; start?: number | null; minutes?: number; title?: string; note?: string; button: string; untimed?: boolean; moveOnly?: boolean; send: (o: { title: string; note: string; day: string; start: number | null; minutes: number }) => Promise<true | string> }) {
  const [o, set] = useState({ title, note, day, time: start == null ? "" : toTime(start).slice(0, 5), minutes }), [busy, setBusy] = useState(false), [problem, setProblem] = useState(""), ready = !!o.title.trim() && !!o.day && (!!o.time || !!untimed);
  const go = async (e: React.FormEvent) => { e.preventDefault(); if (!ready) return; setBusy(true); setProblem(""); const r = await send({ title: o.title.trim(), note: o.note.trim(), day: o.day, start: toMinutes(o.time || null), minutes: o.minutes }); if (r !== true) { setProblem(r); setBusy(false); } };
  return <form onSubmit={(e) => void go(e)}>{!moveOnly && <label className="ea-field">What it is for<input required maxLength={300} value={o.title} onChange={(e) => set({ ...o, title: e.target.value })} /></label>}
    <div className="ea-grid"><label className="ea-field">Day<input type="date" required value={o.day} onChange={(e) => set({ ...o, day: e.target.value })} /></label><label className="ea-field">Time<input type="time" step={300} required={!untimed} value={o.time} onChange={(e) => set({ ...o, time: e.target.value })} /></label></div>
    <label className="ea-field">How long<select value={o.minutes} onChange={(e) => set({ ...o, minutes: Number(e.target.value) })}>{[...new Set([15, 30, 45, 60, 90, 120, 180, 240, o.minutes])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{m < 60 ? `${m} minutes` : `${m / 60} hour${m === 60 ? "" : "s"}`}</option>)}</select></label>
    <label className="ea-field">{moveOnly ? "Why" : "Anything Storm should know"}<textarea rows={4} maxLength={4000} value={o.note} onChange={(e) => set({ ...o, note: e.target.value })} /></label>
    {problem && <p role="alert">{problem}</p>}<button className="ea-cta" disabled={busy || !ready}>{busy ? "Checking" : button}</button></form>;
}

export function CalendarPage({ f, threads }: { f: Founder; threads: Threads }) {
  const [start, setStart] = useState(f.today), [open, setOpen] = useState<Open | null>(null), to = addDays(start, 6), q = useSeenCalendar(start, to), classes = useClubClasses(start, to), asking = useAsking(), works = f.may("calendar"), close = () => setOpen(null);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i)), c = q.data, at = (s: number | null, e?: number | null) => (s == null ? "Any time" : e == null ? clock(s) : `${clock(s)} to ${clock(e)}`);
  const lines = (d: string) => [
    ...(c?.entries ?? []).filter((x) => x.day === d).map((x, i) => ({ key: `e${i}`, at: x.start, when: at(x.start, x.end), title: x.title, about: x.level === "busy" ? "Storm is not free" : x.level === "collab" ? "Storm’s calendar, open for you to change" : "Storm’s calendar", go: x.level === "busy" ? undefined : () => setOpen({ kind: "entry", entry: x }), free: false })),
    ...(c?.times ?? []).filter((x) => x.day === d).map((x) => ({ key: x.id, at: x.start, when: at(x.start, x.end), title: "Open to ask for", about: x.note ?? "Storm shared this time", go: works ? () => setOpen({ kind: "ask", day: d, start: x.start }) : undefined, free: true })),
    ...f.data.shared.filter((x) => x.kind === "task" && !x.revoked_at && !x.done_at && x.item_date === d).map((x) => ({ key: x.id, at: toMinutes(x.start_time), when: at(toMinutes(x.start_time)), title: x.title, about: x.assigned === "assistant" ? "Yours to do" : "Storm has this", go: () => setOpen({ kind: "work", id: x.id }), free: false })),
    ...f.data.events.filter((x) => x.date === d).map((x) => ({ key: x.key, at: x.start, when: at(x.start), title: x.title, about: x.place ? `Club event, ${x.place}` : "Club event", go: () => setOpen({ kind: "event", e: x }), free: false })),
  ].sort((a, b) => (a.at ?? -1) - (b.at ?? -1));
  const drawer = () => {
    if (!open) return null;
    if (open.kind === "work") { const x = f.data.shared.find((s) => s.id === open.id); return x && !x.revoked_at ? <WorkDrawer key={x.id} f={f} x={x} threads={threads} onClose={close} /> : <Drawer title="No longer shared" about="Storm has taken this one back." onClose={close}>{null}</Drawer>; }
    if (open.kind === "event") return <Drawer title={open.e.title} about={`${longDay(open.e.date)}${open.e.start == null ? "" : ` at ${clock(open.e.start)}`}${open.e.place ? `, ${open.e.place}` : ""}.`} onClose={close}><p>Its preparation list opens from Today.</p></Drawer>;
    if (open.kind === "ask") { const x = open.entry; return <Drawer title={x ? `Move ${x.title}` : "Ask for a time"} about="Nothing goes on Storm’s calendar until Storm says yes." onClose={close}>
      <TimeForm key={`${open.day}${x?.id ?? ""}`} day={open.day} start={open.start} minutes={x?.start != null && x.end != null ? x.end - x.start : 30} title={x?.title ?? ""} moveOnly={!!x} button={x ? "Ask to move it" : "Send to Storm"} send={async (o) => { const r = await asking.propose({ ...o, start: o.start!, item: x?.id }); if (r === true) { toast("Storm has it"); close(); } return r; }} /></Drawer>; }
    // The entry may have been closed or changed while it was open.
    const x = c?.entries.find((e) => e.id === open.entry.id && e.id) ?? (open.entry.id ? null : open.entry); if (!x) return <Drawer title="No longer shared" about="This is not on the calendar you can see." onClose={close}>{null}</Drawer>;
    return <Drawer title={x.title} about={`${longDay(x.day)}, ${at(x.start, x.end).toLowerCase()}`} onClose={close}>{x.level === "collab" && works && x.id
      ? <TimeForm key={x.id} untimed day={x.day} start={x.start} minutes={x.start != null && x.end != null ? x.end - x.start : 30} title={x.title} note={x.note ?? ""} button="Save the change" send={async (o) => { const r = await asking.change(x.id!, o); if (r === true) { toast("Changed for you both"); close(); } return r; }} />
      : <>{x.note && <p className="ea-words">{x.note}</p>}{works && x.id && <button className="ea-cta" onClick={() => setOpen({ kind: "ask", day: x.day, start: x.start ?? undefined, entry: x })}>Ask to move it</button>}</>}</Drawer>;
  };
  return <>
    <header className="ea-head"><h1>The <i>calendar.</i></h1><p>What Storm shares with you, your own work and the club’s days. A blank space does not mean Storm is free, so ask and it will be checked.</p></header>
    <div className="ea-flex"><div className="ea-actions"><button aria-label="The week before" onClick={() => setStart(addDays(start, -7))}>‹</button><button onClick={() => setStart(f.today)}>This week</button><button aria-label="The next week" onClick={() => setStart(addDays(start, 7))}>›</button></div><span className="ea-dim">{monthDay(start)} to {monthDay(to)}</span>{works && <button className="ea-cta" onClick={() => setOpen({ kind: "ask", day: start < f.today ? f.today : start })}>Ask for a time</button>}</div>
    {q.isError && <p role="alert">Storm’s calendar didn’t load, so this is not the whole picture. <button className="ea-link" onClick={() => void q.refetch()}>Try again</button></p>}
    {classes.isError && <p role="alert">The class schedule didn’t load. <button className="ea-link" onClick={() => void classes.refetch()}>Try again</button></p>}
    {!!c?.proposals.length && <section className="ea-card"><h2>What you asked for</h2><ul className="ea-list">{c.proposals.slice(0, 8).map((p) => <li key={p.id} className="ea-line"><time>{capital(dayWord(p.day, f.today))}</time><div><b>{p.title}</b><span className="ea-dim">{clock(p.start)}, {SAID[p.status].toLowerCase()}{p.answer ? `: “${p.answer}”` : ""}</span>{p.status === "waiting" && works && <button className="ea-link" aria-label={`Take back ${p.title}`} onClick={() => void asking.withdraw(p.id).then((r) => { if (r !== true) toast.error(r); })}>Take it back</button>}</div></li>)}</ul></section>}
    <div className="ea-groups">{days.map((d) => { const l = lines(d), n = (classes.data ?? []).filter((x) => x.date === d).length; return <section key={d} className="ea-card"><div className="ea-flex"><h2>{capital(dayWord(d, f.today))}</h2><span className="ea-dim">{n ? plural(n, "class", "classes") : ""}</span></div>
      {q.isLoading ? <p role="status">Opening the day.</p> : l.length ? <ul className="ea-list">{l.map((x) => <li key={x.key} className="ea-line" data-free={x.free || undefined}><time>{x.when}</time>{x.go ? <button className="ea-open" onClick={x.go}><b>{x.title}</b><span className="ea-dim">{x.about}</span></button> : <div><b>{x.title}</b><span className="ea-dim">{x.about}</span></div>}</li>)}</ul> : <p className="ea-dim">Nothing shared.</p>}</section>; })}</div>
    {drawer()}
  </>;
}
