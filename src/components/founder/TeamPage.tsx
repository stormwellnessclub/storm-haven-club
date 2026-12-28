import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { Founder } from "@/hooks/useFounder";
import type { Team } from "@/hooks/useFounderAgents";
import { clock, dayWord, detroitParts, toMinutes } from "@/lib/founder";
import { agentJobs, agentName, agentNow, AGENTS, DEPARTMENTS, inMarketing, sourceName, sourcesFor, teamFor, type AgentKey, type AgentRun } from "@/lib/founderAgents";
import { MARKETING_TEAM, type MarketingJob } from "@/lib/founderMarketing";
import type { Campaigns, Taught } from "@/hooks/useOffice";
import { CHANNELS, type Channel } from "@/lib/founderOffice";
import { AgentMark } from "./AgentMark";
import { cap, PageHead, Section, Sheet } from "./bits";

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
    <div className="fd-row"><button className="fd-go" disabled={!text.trim() || busy || team.off || team.paused}>{busy ? "Working" : "Ask"}</button>{children?.(text, () => setText(""))}</div></form>;
}
/** A request as a heading: its first sentence, cut between words. */
export const short = (ask: string) => { const line = ask.split("\n")[0], s = line.match(/^.+?[.?](?=\s|$)/)?.[0].replace(/\.$/, "") ?? line; return s.length > 90 ? `${s.slice(0, 90).replace(/[\s,:]+\S*$/, "")}…` : s; };
const KIND = { post: "Post", video: "Film", email: "Email", text: "Text", plan: "Plan" } as const;

/** Keeps a finished draft in a campaign, where it gets versions, a preview and the owner's yes. */
function Keep({ c, draft, brand, onClose }: { c: Campaigns; draft: { title: string; text: string; kind?: keyof typeof KIND }; brand: "club" | "durant"; onClose: () => void }) {
  const plans = c.plans.filter((p) => p.brand === brand), [plan, setPlan] = useState(plans[0]?.id ?? "new"), [name, setName] = useState(""), [channel, setChannel] = useState<Channel>(draft.kind === "email" ? "email" : draft.kind === "text" ? "text" : draft.kind === "video" ? "reel" : "instagram"), [saving, setSaving] = useState(false);
  const go = async (e: React.FormEvent) => { e.preventDefault(); setSaving(true); const id = plan === "new" ? (await c.addPlan({ brand, name: name.trim() }))?.id : plan; if (id && (await c.addPieces([{ plan_id: id, channel, title: draft.title.slice(0, 200), words: draft.text.slice(0, 9000) }]))) onClose(); setSaving(false); };
  return <Sheet title="Put this in a campaign" about="It waits there for your yes. Nothing goes out." onClose={onClose}><form className="fd-form" onSubmit={go}><label>Campaign<select value={plan} onChange={(e) => setPlan(e.target.value)}>{plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}<option value="new">A new one</option></select></label>{plan === "new" && <label>Name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} required autoFocus /></label>}<label>What it is<select value={channel} onChange={(e) => setChannel(e.target.value as Channel)}>{Object.entries(CHANNELS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label><button className="fd-go" disabled={saving || (plan === "new" && !name.trim())}>Add it</button></form></Sheet>;
}
/** One finished answer: what to do, the words themselves, where the facts came from, and who works on it next. */
function Work({ f, team, run, first, c, open }: { f: Founder; team: Team; run: AgentRun; first: boolean; c: Campaigns; open: (k: AgentKey) => void }) {
  const [shown, setShown] = useState(first), [keep, setKeep] = useState<number | null>(null), r = run.result!, other = f.owner ? "assistant" : "owner", at = detroitParts(run.created_at), left = r.tasks.map((_, i) => i).filter((i) => !run.taken.includes(i)), [saving, setSaving] = useState(false), market = inMarketing(run.agent);
  const take = async (picks: number[]) => { setSaving(true); await team.take(run, picks); setSaving(false); };
  const copy = async (t: string) => { try { await navigator.clipboard.writeText(t); toast("Copied"); } catch { toast.error("That didn’t copy. Select the words and copy them yourself."); } };
  // A part counts as handed over once that specialist has been asked for exactly it.
  const given = (h: { agent: AgentKey; ask: string }) => team.runs.find((x) => x.agent === h.agent && x.ask === h.ask && x.status !== "failed"), waiting = (r.handoffs ?? []).filter((h) => !given(h) && !team.working(h.agent));
  return <article className="fd-work"><button className="fd-work-ask" aria-expanded={shown} onClick={() => setShown(!shown)}><strong>{short(run.ask)}</strong><small>{cap(dayWord(at.date, f.today))} at {clock(at.minutes)}</small></button>
    {shown && <div className="fd-work-body">{r.say && <p className="fd-say">{r.say}</p>}
      {!!r.looked?.length && <p className="fd-soft">Read for this: {r.looked.map((l) => `${sourceName(l.source)}, at ${clock(detroitParts(l.read_at).minutes)}`).join("; ")}.</p>}
      {!!r.handoffs?.length && <section><div className="fd-between"><h3>Who does what</h3>{waiting.length > 0 && <button className="fd-go" disabled={team.off || team.paused} onClick={() => waiting.forEach((h) => void team.ask(h.agent, h.ask))}>{waiting.length === 1 ? "Start this part" : `Start ${waiting.length === r.handoffs.length ? "all" : "the other"} ${waiting.length}`}</button>}</div>{waiting.length > 0 && <small>Each part uses one AI job.</small>}
        <ul className="fd-plain">{r.handoffs.map((h) => { const g = given(h); return <li key={h.agent} className="fd-between"><span><strong>{agentName(h.agent)}</strong><small>{h.ask}</small></span>{g?.status === "ready" ? <button onClick={() => open(h.agent)}>Read it</button> : <small>{team.working(h.agent) ? "Working on it" : "Not started"}</small>}</li>; })}</ul></section>}
      {r.tasks.length > 0 && <section><div className="fd-between"><h3>Next steps</h3>{left.length > 1 && <button className="fd-go" disabled={saving} onClick={() => void take(left)}>Add all {left.length}</button>}</div>
        <ul className="fd-plain">{r.tasks.map((t, i) => { const e = f.data.events.find((x) => x.key === t.event), m = toMinutes(t.time), added = run.taken.includes(i); return <li key={i} className="fd-between"><span><strong>{t.title}</strong><small>{t.date ? `${cap(dayWord(t.date, f.today))}${m != null && !e ? ` at ${clock(m)}` : ""}` : "No day yet"}{e ? `, for ${e.title}` : ""}. For {t.who === "me" ? "you" : f.owner ? "your assistant" : "the owner"}.</small></span>
          <button disabled={added || saving} onClick={() => void take([i])}>{added ? "Added" : t.who === "me" ? "Add to my list" : `Give to ${f.owner ? "assistant" : "the owner"}`}</button></li>; })}</ul></section>}
      {r.drafts.map((d, i) => { const plan = d.kind === "plan"; return <section className="fd-draft" key={i}><div className="fd-between"><h3>{d.title}</h3>{d.kind && <small>{KIND[d.kind]}</small>}</div>{!!d.flags?.length && <p className="fd-warn" role="note">Look at this before you use it. {d.flags.join(". ")}.</p>}<p className="fd-words">{d.text}</p>
        <div className="fd-row">{(market || run.agent === "brand") && !plan && <button className="fd-go" onClick={() => setKeep(i)}>Put it in a campaign</button>}<button onClick={() => void copy(d.text)}>Copy</button><button onClick={() => void f.act.addShared([{ title: `${plan ? "Follow" : "Use"} this: ${d.title}`.slice(0, 300), note: d.text, assigned: other }]).then(() => toast(f.owner ? "Your assistant has it now" : "The owner has it now"), () => undefined)}>{f.owner ? "Give to assistant" : "Send to the owner"}</button>
          {market && !plan && run.agent !== "voice" && <button disabled={team.working("voice") || team.off || team.paused} onClick={() => { void team.ask("voice", `Check these words. Say keep, change or reject, why in one line, and write the better version.\n\n${d.text}`.slice(0, 2000)); open("voice"); }}>Ask Brand voice</button>}</div>{keep === i && <Keep c={c} draft={d} brand={run.agent === "brand" ? "durant" : "club"} onClose={() => setKeep(null)} />}</section>; })}
      <button className="fd-text fd-start" onClick={() => { void team.mark(run.id, { removed_at: new Date().toISOString() }); toast("Removed", { action: { label: "Undo", onClick: () => void team.mark(run.id, { removed_at: null }) } }); }}>Remove this</button></div>}</article>;
}

/** What one agent was taught, and a place to teach it more. */
function Lessons({ taught, scope, name }: { taught: Taught; scope: string; name: string }) {
  const [text, setText] = useState(""), list = taught.list.filter((m) => m.scope === scope);
  return <Section title={scope === "everyone" ? "What they all remember" : `What ${name} remembers`}>{list.length > 0 && <ul className="fd-plain">{list.map((m) => <li key={m.id} className="fd-between"><span>{m.rule}{m.came_from && <small>From {m.came_from}</small>}</span><button className="fd-text" onClick={() => void taught.forget(m)}>Forget</button></li>)}</ul>}
    <form className="fd-form" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { void taught.teach(scope, text); setText(""); } }}><label>{list.length ? "Teach something else" : "Teach them how you like things"}<input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder={scope === "everyone" ? "Keep answers short" : "Never suggest a class before 9 am"} /></label><button disabled={!text.trim()}>Remember this</button></form><small>It is sent with their next request, and never shapes your assistant’s side.</small></Section>;
}

/** One agent's desk: what it sees, what it offers, and everything it has made. */
export function AgentDesk({ f, team, agent, c, taught, open, back }: { f: Founder; team: Team; agent: AgentKey; c: Campaigns; taught: Taught; open: (k: AgentKey) => void; back: () => void }) {
  const name = agentName(agent), does = MARKETING_TEAM.find((x) => x.key === agent)?.does ?? AGENTS.find((x) => x.key === agent)!.does, now = agentNow(agent, team.view), runs = team.runs.filter((r) => r.agent === agent && r.status === "ready" && r.result), busy = team.working(agent), problem = team.problems[agent], asking = team.busy[agent] ?? team.runs.find((r) => r.agent === agent && r.status === "working")?.ask;
  const [text, setText] = useState(""), [job, setJob] = useState<MarketingJob | null>(null), box = useRef<HTMLTextAreaElement>(null), stop = busy || team.off || team.paused, sees = sourcesFor(agent, f.side);
  const unseen = runs.filter((r) => !r.seen_at).map((r) => r.id).join();
  useEffect(() => { for (const id of unseen.split(",").filter(Boolean)) void team.mark(id, { seen_at: new Date().toISOString() }); }, [unseen]); // eslint-disable-line react-hooks/exhaustive-deps
  const send = (words: string) => { if (!words.trim() || stop) return; void team.ask(agent, words.slice(0, 2000)); setText(""); setJob(null); };
  const start = (j: MarketingJob) => { if (!j.needs) return send(j.ask); setJob(j); setTimeout(() => box.current?.focus()); };
  return <div className="fd-page"><button className="fd-text fd-start" onClick={back}>‹ All agents</button>
    <section className="fd-desk"><div><AgentMark k={agent} state={markState(team, agent)} /><h1>{name}</h1><p>{does}.</p><p className="fd-now-line">{now.line}</p></div>
      <div className="fd-stack"><form className="fd-ask" onSubmit={(e) => { e.preventDefault(); if (text.trim()) send(job ? `${job.ask}\n\n${text}` : text); }}>{job && <p className="fd-between"><strong>{job.label}</strong><button type="button" className="fd-text" onClick={() => setJob(null)}>Cancel</button></p>}
        <textarea ref={box} rows={job ? 5 : 2} aria-label={job ? job.needs : `Ask ${name}`} placeholder={job ? `Paste here: ${job.needs![0].toLowerCase()}${job.needs!.slice(1)}` : "Ask in your own words"} maxLength={2000 - (job ? job.ask.length + 2 : 0)} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !job && !e.nativeEvent.isComposing) { e.preventDefault(); send(text); } }} /><div className="fd-row"><button className="fd-go" disabled={!text.trim() || stop}>{busy ? "Working" : "Ask"}</button></div></form>
        <div className="fd-jobs">{agentJobs(agent, team.view).slice(0, 6).map((j) => <button key={j.label} disabled={stop} aria-pressed={job?.label === j.label || undefined} onClick={() => start(j)}>{j.label}</button>)}</div></div></section>
    {team.off && <p className="fd-note" role="alert">Your agents aren’t switched on yet. The rest of the dashboard works as usual.</p>}{team.paused && <p className="fd-note">Agents are paused.</p>}
    {problem && <div className="fd-note" role="alert"><p>{problem.text}</p><div className="fd-row"><button className="fd-go" onClick={() => void team.ask(agent, problem.ask)}>Try again</button></div></div>}
    {busy && <div className="fd-working" role="status"><AgentMark k={agent} state="working" size={44} /><div><strong>{name} is working on it</strong><p>{short(asking ?? "")}</p><small>You can open another page. It will be here when you come back.</small></div></div>}
    <div className="fd-works">{runs.map((r, i) => <Work key={r.id} f={f} team={team} run={r} first={i === 0} c={c} open={open} />)}</div>
    {!runs.length && !busy && !problem && !team.off && !team.loading && <p>Nothing here yet. Pick one of the jobs above, or ask for something of your own.</p>}
    {f.owner && <Lessons key={agent} taught={taught} scope={agent} name={name} />}
    <details className="fd-done fd-section"><summary>What {name} can see</summary><p>Only this, plus what you type, what you taught them and your last few requests here. It goes to the site’s AI service when you ask for something. Client names, contact details and pay amounts from club records are left out. If you type a name yourself, it is included.</p>{sees.length > 0 && <p>When a request needs it, they may also read: {sees.map(sourceName).join(", ")}. What they read is listed with the answer.</p>}<pre>{team.brief(agent)}</pre><p>Nothing is ever sent, posted or booked by an agent. You decide what to use.</p></details></div>;
}

function Controls({ f, team, taught, writing }: { f: Founder; team: Team; taught: Taught; writing?: { on: boolean; set: (v: boolean) => void } }) {
  const s = f.data.settings, limit = s?.jobs_a_day ?? 40, used = team.runs.filter((r) => r.status !== "failed" && detroitParts(r.created_at).date === f.today).length, set = (o: Parameters<typeof f.act.setSettings>[0]) => f.quiet(f.act.setSettings(o));
  return <div className="fd-two"><Section title="You’re in charge"><button className={`fd-start ${team.paused ? "fd-go" : ""}`} onClick={() => set({ paused: !team.paused })}>{team.paused ? "Start everyone again" : "Pause everyone"}</button><p className="fd-soft">{team.paused ? "Nobody can start work, for you or your assistant, and the club checks are off too." : "They work only when someone asks."} At least {used} of {limit} AI jobs used today.</p>
      <label className="fd-inline">Most AI jobs in a day<select value={limit} onChange={(e) => set({ jobs_a_day: Number(e.target.value) })}>{[...new Set([0, 5, 10, 20, 40, 80, limit])].sort((a, b) => a - b).map((n) => <option key={n}>{n}</option>)}</select></label><small>Each job uses AI credits from your Lovable account.</small>
      {writing && <><label className="fd-check"><input type="checkbox" checked={writing.on} onChange={(e) => writing.set(e.target.checked)} />Have Marketing write one post a day</label><small>Off until you tick it. It uses one AI job on each day you open this page.</small></>}</Section>
    <Lessons taught={taught} scope="everyone" name="everyone" /></div>;
}
/** Everyone, by the part of the business they look after. */
export function AgentsPage({ f, team, taught, writing, open }: { f: Founder; team: Team; taught: Taught; writing?: { on: boolean; set: (v: boolean) => void }; open: (k: AgentKey) => void }) {
  const may = new Set<string>(teamFor(f.side).map((a) => a.key)), fresh = team.ready;
  return <div className="fd-page"><PageHead title="Agents">They look, think and write. You decide. None of them can send, post, book or pay.</PageHead>
    {fresh.length > 0 && <Section title="Finished and waiting to be read"><ul className="fd-rows">{fresh.slice(0, 6).map((r) => <li key={r.id}><button onClick={() => open(r.agent)}><span><strong>{r.result?.drafts[0]?.title ?? short(r.ask)}</strong><small>{agentName(r.agent)}</small></span><i aria-hidden="true">›</i></button></li>)}</ul></Section>}
    {DEPARTMENTS.map((d) => ({ ...d, agents: d.agents.filter((k) => may.has(k) || inMarketing(k)) })).filter((d) => d.agents.length).map((d) => <section key={d.name} className="fd-dept"><h2>{d.name}</h2><ul className="fd-team">{d.agents.map((k) => { const s = markState(team, k), now = agentNow(k, team.view); return <li key={k}><button data-state={s} onClick={() => open(k)}><AgentMark k={k} state={s} /><strong>{agentName(k)}</strong><span>{s === "working" ? "Working on it now." : s === "ready" ? "Your work is ready to read." : now.line}</span></button></li>; })}</ul></section>)}
    {f.owner && <Controls f={f} team={team} taught={taught} writing={writing} />}</div>;
}
