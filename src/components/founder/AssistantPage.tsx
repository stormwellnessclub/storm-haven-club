import { useState } from "react";
import type { Founder } from "@/hooks/useFounder";
import { isLate, plural, suggestDates, dayWord, detroitParts, type SharedItem } from "@/lib/founder";
import { DayLine, NextEvents, QuickAdd } from "./TodayPage";
import { dueText, PageHead, Section, Tick, who, type Editing } from "./bits";
import type { PageKey } from "@/lib/founder";
import type { Team } from "@/hooks/useFounderAgents";
import type { AgentKey } from "@/lib/founderAgents";
import { TeamStrip } from "./TeamPage";

function Notes({ f }: { f: Founder }) {
  const [text, setText] = useState(""), [saving, setSaving] = useState(false), list = f.data.shared.filter((x) => x.kind === "note").sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 8), other = f.owner ? "your assistant" : "the owner";
  const send = async (e: React.FormEvent) => { e.preventDefault(); if (!text.trim()) return; setSaving(true); try { await f.act.addShared([{ kind: "note", title: text.trim(), assigned: f.owner ? "assistant" : "owner" }]); setText(""); } catch { /* the words stay in the box */ } setSaving(false); };
  return <Section title="Notes"><form className="fd-form" onSubmit={send}><label>{f.owner ? "Leave your assistant a note" : "Update the owner"}<textarea rows={3} maxLength={300} value={text} onChange={(e) => setText(e.target.value)} placeholder={f.owner ? "What your assistant should know today" : "What got done, and what is stuck"} /></label><button className="fd-go" disabled={!text.trim() || saving}>Leave the note</button></form>
    <ul className="fd-plain">{list.map((n) => <li key={n.id}><p>{n.title}</p><small>From {who(f, n.created_by)}, {dayWord(detroitParts(n.created_at).date, f.today)}{n.done_at ? `. ${n.created_by === f.side ? `Seen by ${other}` : "You saw this"}` : ""}</small>{!n.done_at && n.created_by !== f.side && <button onClick={() => f.quiet(f.act.change("shared", [n.id], { done_at: new Date().toISOString() }))}>Got it</button>}</li>)}</ul></Section>;
}
/** The owner's view of the assistant's work, and the assistant's own home page. */
export function AssistantPage({ f, team, desk, onEdit, go }: { f: Founder; team: Team; desk: (k: AgentKey) => void; onEdit: (e: Editing) => void; go: (p: PageKey, e?: string) => void }) {
  const { data, today, act } = f, mine = data.shared.filter((x) => x.assigned === "assistant" && x.kind !== "note" && (x.kind === "task" || x.event_key));
  const open = mine.filter((x) => !x.done_at).sort((a, b) => Number(b.urgent) - Number(a.urgent) || (a.item_date ?? "9").localeCompare(b.item_date ?? "9")), done = mine.filter((x) => x.done_at).sort((a, b) => b.done_at!.localeCompare(a.done_at!)).slice(0, 10);
  const first = open.filter((x) => x.urgent || (x.item_date && x.item_date <= today)), tasks = open.filter((x) => !first.includes(x)), soon = tasks.filter((x) => x.item_date), none = tasks.filter((x) => !x.item_date), late = open.filter((x) => isLate(x, today)).length;
  const dates = suggestDates(data.shared, data.events, today), asked = data.shared.filter((x) => x.kind === "task" && x.assigned === "owner" && !x.done_at);
  const row = (x: SharedItem) => <li key={x.id} className="fd-item" data-hot={x.urgent || undefined}><Tick label={x.title} onClick={() => void act.changeWithUndo("shared", x, { done_at: new Date().toISOString() }, "Done")} /><button className="fd-open" onClick={() => onEdit({ table: "shared", item: x })}><strong>{x.title}</strong><small>{x.urgent ? "Urgent. " : ""}{dueText(x, today)}{x.event_key ? `, for ${data.events.find((e) => e.key === x.event_key)?.title ?? "an event"}` : ""}</small></button><div className="fd-row"><button onClick={() => void act.changeWithUndo("shared", x, { assigned: "owner" }, f.owner ? "This is yours now" : "The owner has this now")}>{f.owner ? "Take it back" : "Pass to the owner"}</button></div></li>;
  const group = (t: string, l: SharedItem[]) => l.length > 0 && <Section title={t}><ul className="fd-items">{l.map(row)}</ul></Section>;
  return <div className="fd-page"><PageHead title={f.owner ? "Assistant" : "Your day"} action={<button className="fd-go" onClick={() => onEdit({ table: "shared", item: { title: "", assigned: "assistant" } })}>{f.owner ? "Give your assistant something" : "Add a task"}</button>}>{open.length ? `${plural(open.length, "thing")} open${late ? `, ${late} late` : ""}. You both see this page change as it happens.` : "Nothing is open right now."}</PageHead>
    {!f.owner && <><div className="fd-stage"><TeamStrip f={f} team={team} open={desk} /></div><QuickAdd f={f} /></>}
    <div className="fd-two"><div className="fd-stack">
      {dates.length > 0 && <article className="fd-do" data-first><h3>{dates.length === 1 ? "One task has no date" : `${dates.length} tasks have no date`}</h3><p>Work without a date slips. This is the order I suggest.</p><ul>{dates.map((x) => <li key={x.item.id}>{x.item.title}: {dayWord(x.date, today)}</li>)}</ul><div className="fd-row"><button className="fd-go" onClick={() => void f.run({ do: "rayDates", dates: dates.map((x) => ({ id: x.item.id, date: x.date })) })}>{dates.length === 1 ? "Use this date" : "Use these dates"}</button></div></article>}
      {group("Start here", first)}{group("Coming up", soon)}{group("No day yet", none)}
      {asked.length > 0 && <Section title={f.owner ? "Your assistant is waiting on you for" : "Waiting on the owner"}><ul className="fd-plain">{asked.map((x) => <li key={x.id}><button className="fd-open" onClick={() => onEdit({ table: "shared", item: x })}><strong>{x.title}</strong><small>{x.urgent ? "Urgent. " : ""}{dueText(x, today)}</small></button></li>)}</ul></Section>}
      {done.length > 0 && <details className="fd-done"><summary>Finished lately</summary><ul className="fd-items">{done.map((x) => <li key={x.id} className="fd-item" data-done><Tick done label={x.title} onClick={() => f.quiet(act.change("shared", [x.id], { done_at: null }))} /><span>{x.title}<small> by {who(f, x.done_by)}</small></span></li>)}</ul></details>}
    </div><div className="fd-stack fd-side">{!f.owner && <><DayLine f={f} onEdit={onEdit} go={go} /><NextEvents f={f} go={go} /></>}<Notes f={f} /></div></div></div>;
}
