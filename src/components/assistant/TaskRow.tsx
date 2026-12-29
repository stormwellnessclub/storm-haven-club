import type { Founder } from "@/hooks/useFounder";
import type { Threads } from "@/hooks/useOffice";
import { plural, type SharedItem } from "@/lib/founder";
import { canWork, followUpDue, isHers, moduleOf, repeatText, whenText } from "@/lib/executive";

/** One line of work, the same on Today and My Work. */
export function TaskRow({ f, x, threads, open }: { f: Founder; x: SharedItem; threads: Threads; open: () => void }) {
  const said = threads.unseen(x.id), stage = x.stage ?? "shared", event = x.event_key && (f.data.events.find((e) => e.key === x.event_key)?.title ?? "an event");
  const tag = x.done_at ? null : x.offer === "open" ? "Offered" : stage === "returned" ? "Sent back" : stage === "review" ? "With Storm" : followUpDue(x, new Date().toISOString()) ? "Follow up now" : stage === "blocked" ? "Stuck" : x.urgent ? "Urgent" : stage === "shared" && x.created_by === "owner" && x.assigned === "assistant" ? "New" : null;
  const toggle = () => (x.done_at ? f.quiet(f.act.change("shared", [x.id], { done_at: null })) : void f.act.changeWithUndo("shared", x, { done_at: new Date().toISOString() }, x.needs_review ? "Sent to Storm for review" : "Completed"));
  const about = [x.done_at ? "Completed" : whenText(x, f.today), x.repeat && !x.done_at ? repeatText(x) : "", x.waiting_on && !x.done_at ? `Waiting on ${x.waiting_on}` : "", said ? plural(said, "new message") : ""].filter(Boolean).join(". ");
  return <li className="ea-task">
    {isHers(x) && canWork(x) && f.may(moduleOf(x)) && stage !== "review" ? <button className="ea-check" aria-pressed={!!x.done_at} aria-label={`${x.done_at ? "Open again" : "Complete"}: ${x.title}`} onClick={toggle}>{x.done_at ? "✓" : ""}</button> : <i className="ea-check" aria-hidden="true" />}
    <button className="ea-open" onClick={open}><b data-done={!!x.done_at || undefined}>{x.title}</b><span className="ea-dim">{about}{event ? `, for ${event}` : ""}</span></button>
    {tag && <span className="ea-tag">{tag}</span>}
    <button className="ea-link" aria-label={`Guide for ${x.title}`} onClick={open}>Guide ↗</button></li>;
}
