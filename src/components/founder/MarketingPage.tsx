import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import type { Founder } from "@/hooks/useFounder";
import type { Team } from "@/hooks/useFounderAgents";
import { clock, dayWord, detroitParts, toMinutes } from "@/lib/founder";
import { agentJobs, agentNow, type AgentKey, type AgentRun } from "@/lib/founderAgents";
import { marketingName, MARKETING_TEAM, type MarketingJob, type MarketingKey } from "@/lib/founderMarketing";
import { cap } from "./bits";
import "./marketing.css";

const KIND = { post: "Post", video: "Film", email: "Email", text: "Text", plan: "Plan" } as const;
const isPlan = (k?: string) => k === "plan";

/** The request as a heading: its first sentence, cut between words. */
const short = (ask: string) => { const s = ask.split("\n")[0].match(/^.+?[.?](?=\s|$)/)?.[0].replace(/\.$/, "") ?? ask.split("\n")[0]; return s.length > 80 ? `${s.slice(0, 80).replace(/[\s,:]+\S*$/, "")}…` : s; };
/** Short lines that open a block of text are its subheads. */
const Words = ({ text }: { text: string }) => <div className="mk-words">{text.split(/\n{2,}/).map((b, i) => { const [first, ...rest] = b.split("\n"), head = rest.length > 0 && first.length < 60 && !/[.,:;?!”"]$|^\d+\.|^[-•]/.test(first) && !/^\w+ \d+: /.test(first); return <p key={i}>{head ? <><strong>{first}</strong>{"\n"}{rest.join("\n")}</> : b}</p>; })}</div>;

/** One finished answer: what to do, the words themselves, and who works on it next. */
function Piece({ f, team, run, open }: { f: Founder; team: Team; run: AgentRun; open: (k: AgentKey) => void }) {
  const r = run.result!, [saving, setSaving] = useState(false), other = f.owner ? "assistant" : "owner", left = r.tasks.map((_, i) => i).filter((i) => !run.taken.includes(i));
  const take = async (l: number[]) => { setSaving(true); await team.take(run, l); setSaving(false); };
  const copy = async (t: string) => { try { await navigator.clipboard.writeText(t); toast("Copied"); } catch { toast.error("That didn’t copy. Select the words and copy them yourself."); } };
  // A part counts as handed over once that specialist has been asked for exactly it.
  const given = (h: { agent: AgentKey; ask: string }) => team.runs.find((x) => x.agent === h.agent && x.ask === h.ask && x.status !== "failed");
  const waiting = (r.handoffs ?? []).filter((h) => !given(h) && !team.working(h.agent));
  return <article className="mk-piece" key={run.id}>
    {r.say && <p className="mk-say">{r.say}</p>}
    {r.drafts.length > 0 && <div className="mk-drafts">{r.drafts.map((d, i) => <section className="mk-draft" key={i} data-kind={d.kind}><header><h3>{d.title}</h3><small>{KIND[d.kind ?? "post"]}</small></header>
      {d.flags?.length ? <p className="mk-flag" role="note">Look at this before you use it. {d.flags.join(". ")}.</p> : null}
      <Words text={d.text} />
      <div className="mk-row"><button className="mk-go" onClick={() => void copy(d.text)}>Copy</button><button onClick={() => void f.act.addShared([{ title: `${isPlan(d.kind) ? "Follow" : "Use"} this: ${d.title}`.slice(0, 300), note: d.text, assigned: other }]).then(() => toast(f.owner ? "Your assistant has it now" : "The owner has it now"), () => undefined)}>{f.owner ? "Give to assistant" : "Send to the owner"}</button>
        {!isPlan(d.kind) && run.agent !== "voice" && <button disabled={team.working("voice") || team.off} onClick={() => { void team.ask("voice", `Check these words. Say keep, change or reject, why in one line, and write the better version.\n\n${d.text}`.slice(0, 2000)); open("voice"); }}>Ask Brand voice</button>}
        {f.owner && (d.kind === "email" || d.kind === "text") && <Link to="/admin/campaign-studio">Open Campaign Studio</Link>}</div></section>)}</div>}
    {(!!r.handoffs?.length || r.tasks.length > 0) && <div className="mk-side">{!!r.handoffs?.length && <section className="mk-hands"><div className="mk-between"><h3>Who does what</h3>{waiting.length > 0 && <button className="mk-go" disabled={team.off} onClick={() => waiting.forEach((h) => void team.ask(h.agent, h.ask))}>{waiting.length === 1 ? "Start this part" : waiting.length < r.handoffs.length ? `Start the other ${waiting.length}` : `Start all ${waiting.length}`}</button>}</div>
      <ul>{r.handoffs.map((h) => { const g = given(h), busy = team.working(h.agent); return <li key={h.agent}><strong>{marketingName(h.agent)}</strong><p>{h.ask}</p>{g?.status === "ready" ? <button onClick={() => open(h.agent)}>Read it</button> : <small>{busy ? "Working on it" : "Not started"}</small>}</li>; })}</ul></section>}
    {r.tasks.length > 0 && <section className="mk-steps"><div className="mk-between"><h3>Next steps</h3>{left.length > 1 && <button disabled={saving} onClick={() => void take(left)}>Add all {left.length}</button>}</div>
      <ul>{r.tasks.map((t, i) => { const m = toMinutes(t.time), added = run.taken.includes(i); return <li key={i}><span><strong>{t.title}</strong><small>{t.date ? `${cap(dayWord(t.date, f.today))}${m != null ? ` at ${clock(m)}` : ""}` : "No day yet"}, for {t.who === "me" ? "you" : f.owner ? "your assistant" : "the owner"}</small></span><button disabled={added || saving} onClick={() => void take([i])}>{added ? "Added" : t.who === "me" ? "Add to my list" : "Give it"}</button></li>; })}</ul></section>}</div>}
    <button className="mk-quiet" onClick={() => { void team.mark(run.id, { removed_at: new Date().toISOString() }); toast("Removed", { action: { label: "Undo", onClick: () => void team.mark(run.id, { removed_at: null }) } }); }}>Remove this work</button>
  </article>;
}

function Desk({ f, team, agent, open }: { f: Founder; team: Team; agent: MarketingKey; open: (k: AgentKey) => void }) {
  const a = MARKETING_TEAM.find((x) => x.key === agent)!, lead = agent === "marketing", runs = team.runs.filter((r) => r.agent === agent && r.status === "ready" && r.result), busy = team.working(agent), problem = team.problems[agent];
  const [text, setText] = useState(""), [job, setJob] = useState<MarketingJob | null>(null), [pick, setPick] = useState<string | null>(null), box = useRef<HTMLTextAreaElement>(null), run = runs.find((r) => r.id === pick) ?? runs[0];
  const unseen = runs.filter((r) => !r.seen_at).map((r) => r.id).join();
  useEffect(() => { for (const id of unseen.split(",").filter(Boolean)) void team.mark(id, { seen_at: new Date().toISOString() }); }, [unseen]); // eslint-disable-line react-hooks/exhaustive-deps
  const send = (words: string) => { if (!words.trim() || busy || team.off) return; void team.ask(agent, words.slice(0, 2000)); setText(""); setJob(null); setPick(null); };
  const start = (j: MarketingJob) => { if (!j.needs) return send(j.ask); setJob(j); setTimeout(() => box.current?.focus()); };
  const room = 2000 - (job ? job.ask.length + 2 : 0);
  return <>
    <section className="mk-ask"><h1>{lead ? "What should your team work on?" : a.name}</h1><p>{lead ? "Give one goal. The director finds the idea and hands each specialist their part." : `${a.does}. ${agentNow(agent, team.view).line}`}</p>
      <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) send(job ? `${job.ask}\n\n${text}` : text); }}>
        {job && <p className="mk-job"><strong>{job.label}</strong><button type="button" onClick={() => setJob(null)}>Cancel</button></p>}
        <textarea ref={box} rows={job ? 5 : 2} maxLength={room} value={text} onChange={(e) => setText(e.target.value)} aria-label={job ? job.needs : `Ask ${a.name}`} placeholder={job ? `Paste here: ${job.needs![0].toLowerCase()}${job.needs!.slice(1)}` : lead ? "Fill the book club, make January feel like Storm" : "Ask in your own words"} />
        <button className="mk-go" disabled={!text.trim() || busy || team.off}>{busy ? "Working" : lead ? "Give it to the team" : "Ask"}</button></form>
      <ul className="mk-jobs">{agentJobs(agent, team.view).slice(0, 6).map((j) => <li key={j.label}><button disabled={busy || team.off} aria-pressed={job?.label === j.label || undefined} onClick={() => start(j)}>{j.label}</button></li>)}</ul></section>
    <section className="mk-work" aria-label="Finished work">
      {team.off && <p role="alert">Your team isn’t switched on yet. The rest of the dashboard works as usual.</p>}
      {problem && <div className="mk-between mk-problem" role="alert"><p>{problem.text}</p><button onClick={() => void team.ask(agent, problem.ask)}>Try again</button></div>}
      {busy && <div className="mk-busy" role="status"><i aria-hidden="true" /><p><strong>{a.name} is working on it.</strong> You can open someone else. It will be here when you come back.</p></div>}
      {run ? <><div className="mk-between"><h2>{short(run.ask)}</h2><small>{cap(dayWord(detroitParts(run.created_at).date, f.today))} at {clock(detroitParts(run.created_at).minutes)}</small></div>
        <Piece key={run.id} f={f} team={team} run={run} open={open} />
        {runs.length > 1 && <details className="mk-more"><summary>Earlier work, {runs.length - 1}</summary><ul>{runs.filter((r) => r !== run).map((r) => <li key={r.id}><button onClick={() => { setPick(r.id); scrollTo({ top: 0 }); }}>{short(r.ask)}</button></li>)}</ul></details>}</>
        : !busy && !problem && !team.off && !team.loading && <p className="mk-none">Nothing made yet. Choose a job above to start.</p>}
      <details className="mk-more"><summary>What this specialist can see</summary><p>This, plus what you type and your last few requests here. It goes to the site’s AI service when you ask. Client names and contact details from club records are left out. Nothing is ever posted or sent by an agent.</p><pre>{team.brief(agent)}</pre></details></section></>;
}

/** The marketing command center: seven specialists, one goal at a time, and everything they have made. */
export function MarketingPage({ f, team, agent, open, back }: { f: Founder; team: Team; agent: MarketingKey; open: (k: AgentKey) => void; back: () => void }) {
  const main = useRef<HTMLElement>(null), first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } main.current?.focus({ preventScroll: true }); }, [agent]);
  return <div className="mk"><aside><p className="mk-title">Marketing</p>
      <nav aria-label="Marketing team"><ul>{MARKETING_TEAM.map((a) => { const busy = team.working(a.key), fresh = team.ready.filter((r) => r.agent === a.key).length; return <li key={a.key}><button aria-current={a.key === agent ? "page" : undefined} onClick={() => open(a.key)}><strong>{a.name}</strong><small data-on={busy || fresh > 0 || undefined}>{busy ? "Working now" : fresh ? "New work to read" : team.runs.some((r) => r.agent === a.key && r.status === "ready") ? "Work finished" : "Ready to start"}</small></button></li>; })}</ul></nav>
      <button className="mk-back" onClick={back}>Back to dashboard</button></aside>
    <main ref={main} tabIndex={-1}><Desk key={agent} f={f} team={team} agent={agent} open={open} /></main></div>;
}
