import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowUp, X } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import type { Founder } from "@/hooks/useFounder";
import type { Team } from "@/hooks/useFounderAgents";
import { clock, dayWord, detroitParts, toMinutes } from "@/lib/founder";
import { agentJobs, agentNow, type AgentKey, type AgentRun } from "@/lib/founderAgents";
import { marketingName, MARKETING_TEAM, type MarketingJob, type MarketingKey } from "@/lib/founderMarketing";
import { cap } from "./bits";
import { MarketingBoard } from "./MarketingBoard";
import { COLOR, shade, short } from "./marketingLook";
import { StormSky } from "./StormSky";
import "./marketing.css";

const KIND = { post: "Post", video: "Film", email: "Email", text: "Text", plan: "Plan" } as const;
const isPlan = (k?: string) => k === "plan";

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
    {!!r.handoffs?.length && <section className="mk-hands"><div className="mk-between"><h3>Who does what</h3>{waiting.length > 0 && <button className="mk-go" disabled={team.off} onClick={() => waiting.forEach((h) => void team.ask(h.agent, h.ask))}>{waiting.length === 1 ? "Start this part" : waiting.length < r.handoffs.length ? `Start the other ${waiting.length}` : `Start all ${waiting.length}`}</button>}</div>
      <ul>{r.handoffs.map((h) => { const g = given(h), busy = team.working(h.agent); return <li key={h.agent}><strong>{marketingName(h.agent)}</strong><p>{h.ask}</p>{g?.status === "ready" ? <button onClick={() => open(h.agent)}>Read it</button> : <small>{busy ? "Working on it" : "Not started"}</small>}</li>; })}</ul></section>}
    {r.drafts.length > 0 && <div className="mk-drafts">{r.drafts.map((d, i) => <section className="mk-draft" key={i} data-kind={d.kind}><header><h3>{d.title}</h3><small>{KIND[d.kind ?? "post"]}</small></header>
      {d.flags?.length ? <p className="mk-flag" role="note">Look at this before you use it. {d.flags.join(". ")}.</p> : null}
      <Words text={d.text} />
      <div className="mk-row"><button className="mk-go" onClick={() => void copy(d.text)}>Copy</button><button onClick={() => void f.act.addShared([{ title: `${isPlan(d.kind) ? "Follow" : "Use"} this: ${d.title}`.slice(0, 300), note: d.text, assigned: other }]).then(() => toast(f.owner ? "Your assistant has it now" : "The owner has it now"), () => undefined)}>{f.owner ? "Give to assistant" : "Send to the owner"}</button>
        {!isPlan(d.kind) && run.agent !== "voice" && <button disabled={team.working("voice") || team.off} onClick={() => { void team.ask("voice", `Check these words. Say keep, change or reject, why in one line, and write the better version.\n\n${d.text}`.slice(0, 2000)); open("voice"); }}>Ask Brand voice</button>}
        {f.owner && (d.kind === "email" || d.kind === "text") && <Link to="/admin/campaign-studio">Open Campaign Studio</Link>}</div></section>)}</div>}
    {r.tasks.length > 0 && <section className="mk-steps"><div className="mk-between"><h3>Next steps</h3>{left.length > 1 && <button disabled={saving} onClick={() => void take(left)}>Add all {left.length}</button>}</div>
      <ul>{r.tasks.map((t, i) => { const m = toMinutes(t.time), added = run.taken.includes(i); return <li key={i}><span><strong>{t.title}</strong><small>{t.date ? `${cap(dayWord(t.date, f.today))}${m != null ? ` at ${clock(m)}` : ""}` : "No day yet"}, for {t.who === "me" ? "you" : f.owner ? "your assistant" : "the owner"}</small></span><button disabled={added || saving} onClick={() => void take([i])}>{added ? "Added" : t.who === "me" ? "Add to my list" : "Give it"}</button></li>; })}</ul></section>}
    <button className="mk-quiet" onClick={() => { void team.mark(run.id, { removed_at: new Date().toISOString() }); toast("Removed", { action: { label: "Undo", onClick: () => void team.mark(run.id, { removed_at: null }) } }); }}>Remove this work</button>
  </article>;
}

function Desk({ f, team, agent, open }: { f: Founder; team: Team; agent: MarketingKey; open: (k: AgentKey) => void }) {
  const a = MARKETING_TEAM.find((x) => x.key === agent)!, lead = agent === "marketing", runs = team.runs.filter((r) => r.agent === agent && r.status === "ready" && r.result), busy = team.working(agent), problem = team.problems[agent];
  const [text, setText] = useState(""), [job, setJob] = useState<MarketingJob | null>(null), [pick, setPick] = useState<string | null>(null), box = useRef<HTMLTextAreaElement>(null), work = useRef<HTMLElement>(null), run = runs.find((r) => r.id === pick) ?? runs[0];
  const unseen = runs.filter((r) => !r.seen_at).map((r) => r.id).join();
  useEffect(() => { for (const id of unseen.split(",").filter(Boolean)) void team.mark(id, { seen_at: new Date().toISOString() }); }, [unseen]); // eslint-disable-line react-hooks/exhaustive-deps
  const send = (words: string) => { if (!words.trim() || busy || team.off) return; void team.ask(agent, words.slice(0, 2000)); setText(""); setJob(null); setPick(null); };
  const start = (j: MarketingJob) => { if (!j.needs) return send(j.ask); setJob(j); setTimeout(() => box.current?.focus()); };
  const room = 2000 - (job ? job.ask.length + 2 : 0);
  return <>
    <section className="mk-ask"><Dialog.Title className="mk-name">{a.name}</Dialog.Title><Dialog.Description>{a.does}. {agentNow(agent, team.view).line}</Dialog.Description>
      <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) send(job ? `${job.ask}\n\n${text}` : text); }}>
        {job && <p className="mk-job"><strong>{job.label}</strong><button type="button" onClick={() => setJob(null)}>Cancel</button></p>}
        <textarea ref={box} rows={job ? 5 : 2} maxLength={room} value={text} onChange={(e) => setText(e.target.value)} aria-label={job ? job.needs : `Ask ${a.name}`} placeholder={job ? `Paste here: ${job.needs![0].toLowerCase()}${job.needs!.slice(1)}` : lead ? "Fill the book club, make January feel like Storm" : "Ask in your own words"} />
        <button className="mk-go" disabled={!text.trim() || busy || team.off}>{busy ? "Working" : lead ? "Give it to the team" : "Ask"}</button></form>
      <ul className="mk-jobs">{agentJobs(agent, team.view).slice(0, 6).map((j) => <li key={j.label}><button disabled={busy || team.off} aria-pressed={job?.label === j.label || undefined} onClick={() => start(j)}>{j.label}</button></li>)}</ul></section>
    <section ref={work} className="mk-work" aria-label="Finished work">
      {team.off && <p role="alert">Your team isn’t switched on yet. The rest of the dashboard works as usual.</p>}
      {problem && <div className="mk-between mk-problem" role="alert"><p>{problem.text}</p><button onClick={() => void team.ask(agent, problem.ask)}>Try again</button></div>}
      {busy && <div className="mk-busy" role="status"><i aria-hidden="true" /><p><strong>{a.name} is working on it.</strong> You can open someone else. It will be here when you come back.</p></div>}
      {run ? <><div className="mk-between"><h3 className="mk-asked">{short(run.ask)}</h3><small>{cap(dayWord(detroitParts(run.created_at).date, f.today))} at {clock(detroitParts(run.created_at).minutes)}</small></div>
        <Piece key={run.id} f={f} team={team} run={run} open={open} />
        {runs.length > 1 && <details className="mk-more"><summary>Earlier work, {runs.length - 1}</summary><ul>{runs.filter((r) => r !== run).map((r) => <li key={r.id}><button onClick={() => { setPick(r.id); work.current?.scrollIntoView({ block: "start" }); }}>{short(r.ask)}</button></li>)}</ul></details>}</>
        : !busy && !problem && !team.off && !team.loading && <p className="mk-none">Nothing made yet. Choose a job above to start.</p>}
      <details className="mk-more"><summary>What this specialist can see</summary><p>This, plus what you type and your last few requests here. It goes to the site’s AI service when you ask. Client names and contact details from club records are left out. Nothing is ever posted or sent by an agent.</p><pre>{team.brief(agent)}</pre></details></section></>;
}

const REST = MARKETING_TEAM.filter((a) => a.key !== "marketing");
/** The marketing command center: the whole team in one sky, one goal at a time, and what it has made below. */
export function MarketingPage({ f, team, agent, open, close, back }: { f: Founder; team: Team; agent: MarketingKey | null; open: (k: AgentKey) => void; close: () => void; back: () => void }) {
  const stage = useRef<HTMLElement>(null), [hover, setHover] = useState<string | null>(null), [goal, setGoal] = useState(""), busy = team.working("marketing"), problem = team.problems.marketing;
  const state = (k: MarketingKey) => (team.working(k) ? "working" as const : team.ready.some((r) => r.agent === k) ? "ready" as const : "calm" as const), at = MARKETING_TEAM.filter((a) => team.working(a.key)).length;
  const send = (words: string) => { if (!words.trim() || busy || team.off) return; void team.ask("marketing", words.slice(0, 2000)); setGoal(""); };
  const spot = (a: (typeof MARKETING_TEAM)[number], i: number) => { const s = state(a.key), t = (i / REST.length) * Math.PI * 2 - Math.PI / 2; return <li key={a.key} style={a.key === "marketing" ? undefined : { left: `${50 + 43 * Math.cos(t)}%`, top: `${50 + 41 * Math.sin(t)}%` }} data-lead={a.key === "marketing" || undefined}>
    <button onClick={() => open(a.key)} onPointerEnter={() => setHover(a.key)} onPointerLeave={() => setHover(null)} onFocus={() => setHover(a.key)} onBlur={() => setHover(null)}><i data-pearl={a.key} style={shade(a.key)} aria-hidden="true" /><strong>{a.name}</strong><small>{s === "working" ? "Working now" : s === "ready" ? "New work" : a.key === "marketing" ? "Runs the team" : ""}</small></button></li>; };
  return <div className="mk">
    <section className="mk-stage" ref={stage}><StormSky stage={stage} hover={hover} pearls={MARKETING_TEAM.map((a) => ({ key: a.key, color: COLOR[a.key], state: state(a.key) }))} />
      <header><h1>Marketing</h1><p role="status">{at ? `${at} of ${MARKETING_TEAM.length} at work` : `${MARKETING_TEAM.length} on your team, ready`}</p><button onClick={back}>Back to dashboard</button></header>
      <nav aria-label="Marketing team"><ul>{spot(MARKETING_TEAM[0], 0)}{REST.map(spot)}</ul></nav>
      <div className="mk-dock">{team.off ? <p role="alert">Your team isn’t switched on yet. The rest of the dashboard works as usual.</p> : problem && <p role="alert">{problem.text} <button onClick={() => void team.ask("marketing", problem.ask)}>Try again</button></p>}
        <form onSubmit={(e) => { e.preventDefault(); send(goal); }}><input value={goal} maxLength={2000} onChange={(e) => setGoal(e.target.value)} aria-label="Give the team a goal" placeholder={busy ? "The director is working on your last goal" : "Give the team a goal"} /><button aria-label="Give it to the team" disabled={!goal.trim() || busy || team.off}><ArrowUp size={22} aria-hidden="true" /></button></form>
        <ul>{agentJobs("marketing", team.view).filter((j) => !j.needs).slice(0, 4).map((j) => <li key={j.label}><button disabled={busy || team.off} onClick={() => send(j.ask)}>{j.label}</button></li>)}</ul></div></section>
    <MarketingBoard f={f} team={team} open={open} />
    <Dialog.Root open={!!agent} onOpenChange={(o) => { if (!o) close(); }}><Dialog.Portal><Dialog.Overlay className="mk-veil" />{agent && <Dialog.Content className="mk mk-panel" style={shade(agent)}><div className="mk-top"><Dialog.Close className="mk-close" aria-label="Close"><X size={20} aria-hidden="true" /></Dialog.Close></div><Desk key={agent} f={f} team={team} agent={agent} open={open} /></Dialog.Content>}</Dialog.Portal></Dialog.Root></div>;
}
