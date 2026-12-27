import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import type { Founder } from "@/hooks/useFounder";
import type { Team } from "@/hooks/useFounderAgents";
import { clock, dayWord, detroitParts, toMinutes } from "@/lib/founder";
import { agentBrief, agentJobs, agentNow, AGENTS, teamFor, type AgentKey, type AgentRun } from "@/lib/founderAgents";
import { AgentMark } from "./AgentMark";
import { cap } from "./bits";

export const markState = (t: Team, k: AgentKey) => (t.working(k) ? "working" as const : t.ready.some((r) => r.agent === k) ? "ready" as const : agentNow(k, t.view).needs ? "needs" as const : "calm" as const);

/** Everyone at a glance: what each agent sees right now, and a way to its desk. */
export function TeamStrip({ f, team, open, current }: { f: Founder; team: Team; open: (k: AgentKey) => void; current?: AgentKey }) {
  return <ul className="fd-team" data-desk={current ? "" : undefined}>{teamFor(f.side).map((a) => {
    const s = markState(team, a.key), now = agentNow(a.key, team.view);
    return <li key={a.key}><button data-agent={a.key} data-state={s} aria-current={current === a.key || undefined} onClick={() => open(a.key)}><AgentMark k={a.key} state={s} /><strong>{a.name}</strong>
      <span>{s === "working" ? "Working on it now." : s === "ready" ? "Your work is ready to read." : now.line}</span></button></li>;
  })}</ul>;
}

export function AskBox({ team, agent, label, placeholder, onAsk, rows = 2, children }: { team: Team; agent: AgentKey; label: string; placeholder: string; onAsk?: () => void; rows?: number; children?: (words: string, clear: () => void) => React.ReactNode }) {
  const [text, setText] = useState(""), busy = team.working(agent);
  const send = (words: string) => { if (!words.trim() || busy) return; void team.ask(agent, words); setText(""); onAsk?.(); };
  return <form className="fd-ask" onSubmit={(e) => { e.preventDefault(); send(text); }}>
    <textarea rows={rows} aria-label={label} placeholder={placeholder} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(text); } }} />
    <div className="fd-row"><button className="fd-go" disabled={!text.trim() || busy || team.off}>{busy ? "Working" : "Ask"}</button>{children?.(text, () => setText(""))}</div></form>;
}
export function Jobs({ team, agent, onAsk }: { team: Team; agent: AgentKey; onAsk?: () => void }) {
  return <div className="fd-jobs">{agentJobs(agent, team.view).map((j) => <button key={j.label} disabled={team.working(agent) || team.off} onClick={() => { void team.ask(agent, j.ask); onAsk?.(); }}>{j.label}</button>)}</div>;
}

function Work({ f, team, run, first }: { f: Founder; team: Team; run: AgentRun; first: boolean }) {
  const [open, setOpen] = useState(first), r = run.result!, other = f.owner ? "assistant" : "owner", at = detroitParts(run.created_at), left = r.tasks.map((_, i) => i).filter((i) => !run.taken.includes(i)), [saving, setSaving] = useState(false);
  const take = async (picks: number[]) => { setSaving(true); await team.take(run, picks); setSaving(false); };
  const copy = async (t: string) => { try { await navigator.clipboard.writeText(t); toast("Copied"); } catch { toast.error("That didn’t copy. Select the words and copy them yourself."); } };
  return <article className="fd-work"><button className="fd-work-ask" aria-expanded={open} onClick={() => setOpen(!open)}><strong>{run.ask}</strong><small>{cap(dayWord(at.date, f.today))} at {clock(at.minutes)}</small></button>
    {open && <div className="fd-work-body">{r.say && <p className="fd-say">{r.say}</p>}
      {r.tasks.length > 0 && <section><div className="fd-between"><h3>Next steps</h3>{left.length > 1 && <button className="fd-go" disabled={saving} onClick={() => void take(left)}>Add all {left.length}</button>}</div>
        <ul className="fd-plain">{r.tasks.map((t, i) => { const e = f.data.events.find((x) => x.key === t.event), m = toMinutes(t.time), added = run.taken.includes(i); return <li key={i} className="fd-between"><span><strong>{t.title}</strong><small>{t.date ? `${cap(dayWord(t.date, f.today))}${m != null && !e ? ` at ${clock(m)}` : ""}` : "No day yet"}{e ? `, for ${e.title}` : ""}. For {t.who === "me" ? "you" : f.owner ? "your assistant" : "the owner"}.</small></span>
          <button disabled={added || saving} onClick={() => void take([i])}>{added ? "Added" : t.who === "me" ? "Add to my list" : `Give to ${f.owner ? "assistant" : "the owner"}`}</button></li>; })}</ul></section>}
      {r.drafts.map((d, i) => <section className="fd-draft" key={i}><h3>{d.title}</h3><p>{d.text}</p><div className="fd-row"><button className="fd-go" onClick={() => void copy(d.text)}>Copy</button><button onClick={() => void f.act.addShared([{ title: `Use this: ${d.title}`.slice(0, 300), note: d.text, assigned: other }]).then(() => toast(`Your ${f.owner ? "assistant" : "owner"} has it now`.replace("Your owner", "The owner")), () => undefined)}>{f.owner ? "Give to assistant" : "Send to the owner"}</button>{f.owner && run.agent === "marketing" && <Link className="fd-text" to="/admin/campaign-studio">Open Campaign Studio</Link>}</div></section>)}
      <button className="fd-text fd-start" onClick={() => { void team.mark(run.id, { removed_at: new Date().toISOString() }); toast("Removed", { action: { label: "Undo", onClick: () => void team.mark(run.id, { removed_at: null }) } }); }}>Remove this</button></div>}</article>;
}

/** One agent's desk: what it sees, what it offers, and everything it has made. */
export function TeamPage({ f, team, agent, open }: { f: Founder; team: Team; agent: AgentKey; open: (k: AgentKey) => void }) {
  const a = AGENTS.find((x) => x.key === agent)!, now = agentNow(agent, team.view), runs = team.runs.filter((r) => r.agent === agent && r.status === "ready" && r.result), busy = team.working(agent), problem = team.problems[agent], asking = team.busy[agent] ?? team.runs.find((r) => r.agent === agent && r.status === "working")?.ask;
  const unseen = runs.filter((r) => !r.seen_at).map((r) => r.id).join();
  useEffect(() => { for (const id of unseen.split(",").filter(Boolean)) void team.mark(id, { seen_at: new Date().toISOString() }); }, [unseen]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="fd-page"><div className="fd-stage" data-agent={agent}><TeamStrip f={f} team={team} open={open} current={agent} />
      <div className="fd-desk"><div><h1>{a.name}</h1><p>{a.does}.</p><p className="fd-now-line">{now.line}</p></div>
        <div className="fd-stack"><AskBox key={agent} team={team} agent={agent} label={`Ask ${a.name}`} placeholder="Tell me what you need, in your own words" /><Jobs team={team} agent={agent} /></div></div></div>
    {team.off && <p role="alert">Your team isn’t switched on yet. The rest of the dashboard works as usual.</p>}
    {problem && <div className="fd-note" role="alert"><p>{problem.text}</p><div className="fd-row"><button className="fd-go" onClick={() => void team.ask(agent, problem.ask)}>Try again</button></div></div>}
    {busy && <div className="fd-working" role="status"><AgentMark k={agent} state="working" size={44} /><div><strong>{a.name} is working on it</strong><p>{asking}</p><small>You can open another page. It will be here when you come back.</small></div></div>}
    <div className="fd-works">{runs.map((r, i) => <Work key={r.id} f={f} team={team} run={r} first={i === 0} />)}</div>
    {!runs.length && !busy && !problem && !team.off && !team.loading && <p>Nothing here yet. Pick one of the jobs above, or ask for something of your own.</p>}
    <details className="fd-done"><summary>What {a.name} can see</summary><p>Only this, plus what you type and your last few requests here. It goes to the site’s AI service when you ask for something. It never includes client names, contact details or pay amounts from club records. If you type a name yourself, it is included.</p><pre>{agentBrief(agent, team.view)}</pre><p>Nothing is ever sent, posted or booked by an agent. You decide what to use.</p></details></div>;
}
