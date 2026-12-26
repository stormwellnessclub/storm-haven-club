import type { Founder } from "@/hooks/useFounder";
import { addDays, dayWord, findTime, clock, GROUPS, myTasks, sittingLength, undated, type Group, type PrivateItem, type SharedItem } from "@/lib/founder";
import { dueText, PageHead, Section, Tick, type Editing } from "./bits";

export function ListPage({ f, onEdit }: { f: Founder; onEdit: (e: Editing) => void }) {
  const { data, today, act } = f, all = myTasks(data.mine), done = () => ({ done_at: new Date().toISOString() });
  const sort = (a: PrivateItem, b: PrivateItem) => (a.item_date ?? "").localeCompare(b.item_date ?? "") || (a.start_time ?? "99").localeCompare(b.start_time ?? "99");
  const now = all.filter((x) => x.item_date && x.item_date <= today).sort(sort), next = all.filter((x) => x.item_date && x.item_date > today).sort(sort);
  const fromRay = data.shared.filter((x) => x.assigned === "owner" && x.kind !== "note" && !x.done_at && (x.kind === "task" || x.event_key)).sort((a, b) => Number(b.urgent) - Number(a.urgent) || (a.item_date ?? "9").localeCompare(b.item_date ?? "9"));
  const groups = (Object.keys(GROUPS) as Group[]).map((g) => ({ g, l: undated(data.mine, g) })).filter((x) => x.l.length > 1), grouped = new Set(groups.flatMap((x) => x.l.map((y) => y.id)));
  const rest = all.filter((x) => !x.item_date && !grouped.has(x.id)), finished = data.mine.filter((x) => x.kind === "task" && x.done_at).sort((a, b) => b.done_at!.localeCompare(a.done_at!)).slice(0, 8);
  const row = (x: PrivateItem) => <li key={x.id} className="fd-item"><Tick label={x.title} onClick={() => void act.changeWithUndo("mine", x, done(), "Done")} /><button className="fd-open" onClick={() => onEdit({ table: "mine", item: x })}><strong>{x.title}</strong>{x.item_date && <small>{dueText(x, today)}</small>}</button>
    <div className="fd-row">{[0, 1].map((n) => { const d = addDays(today, n); return x.item_date === d ? null : <button key={n} onClick={() => void act.changeWithUndo("mine", x, { item_date: d, start_time: null }, `Moved to ${dayWord(d, today)}`)}>{n ? "Tomorrow" : "Today"}</button>; })}<button onClick={() => onEdit({ table: "mine", item: x, give: true })}>Give to assistant</button></div></li>;
  const sharedRow = (x: SharedItem) => <li key={x.id} className="fd-item" data-hot={x.urgent || undefined}><Tick label={x.title} onClick={() => void act.changeWithUndo("shared", x, done(), "Done, and your assistant can see it")} /><button className="fd-open" onClick={() => onEdit({ table: "shared", item: x })}><strong>{x.title}</strong><small>{x.urgent ? "Urgent. " : ""}{dueText(x, today)}{x.event_key ? `, for ${data.events.find((e) => e.key === x.event_key)?.title ?? "an event"}` : ""}</small></button><div className="fd-row"><button onClick={() => void act.changeWithUndo("shared", x, { assigned: "assistant" }, "Your assistant has this now")}>Give to assistant</button></div></li>;
  const empty = !all.length && !fromRay.length;
  return <div className="fd-page fd-narrow"><PageHead title="My list" action={<button className="fd-go" onClick={() => onEdit({ table: "mine", item: { title: "" } })}>Add to my list</button>}>Private to you, except what you and your assistant share.</PageHead>
    {empty && <p>Your list is clear.</p>}
    {fromRay.length > 0 && <Section title="Shared with your assistant, waiting on you"><ul className="fd-items">{fromRay.map(sharedRow)}</ul></Section>}
    {now.length > 0 && <Section title="Today and earlier"><ul className="fd-items">{now.map(row)}</ul></Section>}
    {next.length > 0 && <Section title="Coming up"><ul className="fd-items">{next.map(row)}</ul></Section>}
    {groups.map(({ g, l }) => { const n = sittingLength(l.length, GROUPS[g].each), t = findTime(n, data.busy, data.now);
      return <Section key={g} title={GROUPS[g].title} action={t && <button onClick={() => void f.run({ do: "sitting", ids: l.map((x) => x.id), title: GROUPS[g].title, ...t, minutes: n })}>Set aside {n} minutes {dayWord(t.date, today)} at {clock(t.start)}</button>}><ul className="fd-items">{l.map(row)}</ul></Section>; })}
    {rest.length > 0 && <Section title="No day yet"><ul className="fd-items">{rest.map(row)}</ul></Section>}
    {finished.length > 0 && <details className="fd-done"><summary>Finished lately</summary><ul className="fd-items">{finished.map((x) => <li key={x.id} className="fd-item" data-done><Tick done label={x.title} onClick={() => f.quiet(act.change("mine", [x.id], { done_at: null }))} /><span>{x.title}</span></li>)}</ul></details>}
  </div>;
}
