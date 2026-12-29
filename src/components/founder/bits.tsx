import { useState, type ReactNode } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { Founder } from "@/hooks/useFounder";
import { addDays, clock, dayWord, isLate, toMinutes, toTime, type PrivateItem, type SharedItem, type Side, type Repeat } from "@/lib/founder";
import { usePrivacy } from "@/hooks/useFounderCalendar";
import { firstChoice, PrivacyFields, type Choice } from "./PrivacyFields";
import { REPEATS } from "@/lib/executive";
import { LIVES, type Life } from "@/lib/founderOffice";

export const who = (f: Founder, s: Side | null) => (s === f.side ? "you" : s === "owner" ? "the owner" : "your assistant");
/** The short form for buttons and menus. */
export const Who = (f: Founder, s: Side) => (s === f.side ? "You" : s === "owner" ? "The owner" : "Assistant");
export const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
/** "Was due Friday", "Tomorrow at 3 pm", "No day yet" */
export function dueText(x: { item_date: string | null; start_time?: string | null; done_at: string | null }, today: string) {
  if (!x.item_date) return "No day yet";
  const t = toMinutes(x.start_time);
  return `${isLate(x, today) ? `Was due ${dayWord(x.item_date, today)}` : cap(dayWord(x.item_date, today))}${t != null ? ` at ${clock(t)}` : ""}`;
}

export function Tick({ done, label, onClick }: { done?: boolean; label: string; onClick: () => void }) {
  return <button type="button" className="fd-tick" aria-pressed={!!done} aria-label={`${done ? "Finished" : "Finish"}: ${label}`} onClick={onClick}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4 8-9" /></svg></button>;
}
export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return <section className="fd-section"><div className="fd-between"><h2>{title}</h2>{action}</div>{children}</section>;
}
export function PageHead({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return <header className="fd-head"><div><h1>{title}</h1>{children && <p>{children}</p>}</div>{action}</header>;
}
export function Sheet({ title, about, onClose, children }: { title: string; about?: string; onClose: () => void; children: ReactNode }) {
  return <Dialog open onOpenChange={(o) => !o && onClose()}><DialogContent className="fd-sheet"><DialogTitle className="fd-sheet-title">{title}</DialogTitle><DialogDescription className={about ? "fd-sheet-about" : "sr-only"}>{about ?? title}</DialogDescription>{children}</DialogContent></Dialog>;
}

export type Editing =
  | { table: "mine"; item: Partial<PrivateItem> & { title: string }; give?: boolean }
  | { table: "shared"; item: Partial<SharedItem> & { title: string } };
/** One form for adding and changing anything on either side. */
export function ItemSheet({ f, editing, onClose }: { f: Founder; editing: Editing; onClose: () => void }) {
  const x = editing.item as Partial<Omit<PrivateItem, "stage" | "kind"> & Omit<SharedItem, "stage">> & { title: string }, isNew = !x.id, kind: string | undefined = x.kind, isEvent = kind === "event" && !x.event_key, isStep = kind === "event" && !!x.event_key;
  const giving = editing.table === "mine" && !!editing.give;
  const [title, setTitle] = useState(x.title), [note, setNote] = useState(giving ? "" : x.note ?? "");
  const [date, setDate] = useState(x.item_date ?? ""), [time, setTime] = useState(x.start_time?.slice(0, 5) ?? ""), [minutes, setMinutes] = useState(x.minutes ?? (isEvent ? 90 : 30));
  const [assigned, setAssigned] = useState<Side>(x.assigned ?? "assistant"), [urgent, setUrgent] = useState(!!x.urgent), [saving, setSaving] = useState(false), [life, setLife] = useState<Life>(x.life ?? "office"), [weeks, setWeeks] = useState(1), [repeat, setRepeat] = useState<Repeat | "">(x.repeat ?? ""), mine = editing.table === "mine" && !giving;
  const privacy = usePrivacy(f, false), [chosen, setChosen] = useState<Choice | null>(null), choice = chosen ?? firstChoice(x as Partial<PrivateItem>, privacy);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || (isEvent && !date) || ((time || (repeat && editing.table === "shared")) && !date)) return;
    setSaving(true);
    try {
      const base = { title: title.trim(), note: note.trim() || null, item_date: date || null, start_time: time || null, minutes: time ? minutes : null };
      if (giving) await f.act.handOff(x.id!, { title: title.trim(), note, date: date || null, urgent });
      else if (editing.table === "mine") {
        const see = { visibility: choice.level || null, share_show: choice.level === "limited" ? choice.show.filter((k) => k === "note" || !choice.words.trim()) : [], share_words: choice.level === "limited" ? choice.words.trim() || null : null }, none = { visibility: null, share_show: [], share_words: null };
        if (isNew) await f.act.addMine(Array.from({ length: date ? weeks : 1 }, (_, i) => ({ ...base, life, ...(date && weeks > 1 ? {} : see), item_date: date ? addDays(date, i * 7) : null })), date && weeks > 1 ? see : undefined);
        // A choice for every repeat is saved on the series, and this one goes back to following it.
        else { if (chosen && choice.all && x.series_id) await f.act.setSeries(x.series_id, see); await f.act.change("mine", [x.id!], { ...base, life, ...(chosen ? (choice.all && x.series_id ? none : see) : {}) }); }
      }
      else { const o = { ...base, assigned, urgent, ...(kind && kind !== "task" ? {} : { repeat: repeat || null }) }; await (isNew ? f.act.addShared([{ ...o, kind: x.kind ?? "task", event_key: x.event_key ?? null }]) : f.act.change("shared", [x.id!], o)); }
      onClose();
    } catch { setSaving(false); }
  };
  const heading = giving ? "Give this to your assistant" : isEvent ? (isNew ? "Add an event" : "Change this event") : isNew ? "Add something" : "Change this";
  return <Sheet title={heading} about={giving ? "Your assistant will see exactly these words. Your own note stays with you." : editing.table === "shared" && !isEvent ? "You both see this." : undefined} onClose={onClose}>
    <form className="fd-form" onSubmit={submit}>
      <label>{isEvent ? "Name" : "What needs to happen"}<input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} required autoFocus /></label>
      <div className="fd-fields">
        <label>Day<input type="date" value={date} onChange={(e) => setDate(e.target.value)} required={isEvent || !!time || !!repeat} /></label>
        {!giving && !isStep && <label>Time<input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>}
        {!giving && !isStep && time && <label>How long<select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>{[...new Set([15, 30, 45, 60, 75, 90, 120, 180, 240, minutes])].sort((a, b) => a - b).map((m) => <option key={m} value={m}>{m < 60 ? `${m} minutes` : `${m / 60} hour${m === 60 ? "" : "s"}`}</option>)}</select></label>}
      </div>
      {mine && <div className="fd-fields"><label>Kind of time<select value={life} onChange={(e) => setLife(e.target.value as Life)}>{LIVES.map((l) => <option key={l.key} value={l.key}>{l.label}</option>)}</select></label>{isNew && date && <label>Repeat<select value={weeks} onChange={(e) => setWeeks(Number(e.target.value))}><option value={1}>Just this once</option><option value={4}>Every week for 4 weeks</option><option value={8}>Every week for 8 weeks</option><option value={12}>Every week for 12 weeks</option></select></label>}</div>}
      {mine && date && <PrivacyFields p={privacy} x={x as Partial<PrivateItem>} life={life} repeats={isNew && weeks > 1} value={choice} set={setChosen} />}
      <label>{isEvent ? "Where" : giving ? "Anything your assistant should know" : "Note"}<textarea value={note} onChange={(e) => setNote(e.target.value)} rows={isEvent ? 1 : 3} maxLength={8000} /></label>
      {editing.table === "shared" && !isEvent && <label>Who has it<select value={assigned} onChange={(e) => setAssigned(e.target.value as Side)}><option value="assistant">{Who(f, "assistant")}</option><option value="owner">{Who(f, "owner")}</option></select></label>}
      {editing.table === "shared" && !isEvent && !isStep && kind !== "note" && <label>Repeat<select value={repeat} onChange={(e) => setRepeat(e.target.value as Repeat | "")}><option value="">Just this once</option>{REPEATS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>}
      {(giving || (editing.table === "shared" && !isEvent)) && <label className="fd-check"><input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} />Urgent</label>}
      <div className="fd-row"><button className="fd-go" disabled={saving}>{saving ? "Saving" : giving ? "Give it to your assistant" : isNew ? "Add it" : "Save"}</button>
        {!isNew && !giving && <button type="button" onClick={() => { void f.act.remove(editing.table, { id: x.id! }); onClose(); }}>Remove</button>}</div>
    </form></Sheet>;
}
/** Default length for something dropped straight onto a time. */
export const timeField = (m: number | null) => (m == null ? null : toTime(m));
