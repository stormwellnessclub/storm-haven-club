import { useState } from "react";
import type { Founder } from "@/hooks/useFounder";
import type { Team } from "@/hooks/useFounderAgents";
import type { Privacy } from "@/hooks/useFounderCalendar";
import { Asked } from "./PrivacySheet";
import type { RecordKey } from "@/lib/founderRecords";
import { useSchedule, type Threads } from "@/hooks/useOffice";
import { clock, isLate, longDay, plural, withRay, type PageKey } from "@/lib/founder";
import { daySentence, KINDS, notices } from "@/lib/founderOffice";
import { agentJobs, teamFor, type AgentKey } from "@/lib/founderAgents";
import { Section, type Editing } from "./bits";
import type { DeskItem } from "./DecisionsPage";
import { Sculpture } from "./Sculpture";
import { Tiles, Trend, useBoard } from "./Figures";
import { ClubPulse, ClubToday } from "./ClubToday";
import { AskBox } from "./TeamPage";
import { NextEvents } from "./TodayPage";

type Go = (p: PageKey, e?: string) => void;
type Props = { f: Founder; team: Team; desk: DeskItem[]; loading: boolean; problem: string | null; threads: Threads; finished: string[]; go: Go; onEdit: (e: Editing) => void; review: (key: string) => void; capture: () => void; openAgent: (k: AgentKey) => void; records: (k: RecordKey, from: string, to: string) => void; p: Privacy };
export function OverviewPage({ f, team, desk, loading, problem, threads, finished, go, onEdit, review, capture, openAgent, records, p }: Props) {
  const [slide, setSlide] = useState(0), limit = f.data.settings?.decisions_a_day ?? 5, l = desk.slice(0, limit), at = l.length ? ((slide % l.length) + l.length) % l.length : 0, x = l[at], h = f.data.now.minutes / 60, b = useBoard(f, records), today = (k: RecordKey) => records(k, f.today, f.today);
  const day = useSchedule(f, f.today, f.today), wrong = notices(f.today, day.list, day.rules, f.data.now), now = f.data.now.minutes, timed = day.list.filter((e) => e.start != null && !e.done), next = timed.filter((e) => e.end > now).slice(0, 6), working = teamFor(f.side).filter((a) => team.working(a.key));
  const theirs = withRay(f.data.shared), late = theirs.filter((t) => isLate(t, f.today)).length, stuck = theirs.filter((t) => t.stage === "blocked").length, unseen = threads.unseen(), notes = f.data.shared.filter((n) => n.kind === "note" && n.created_by !== f.side && !n.done_at);
  return <div className="fd-page">
    <section className="fd-scene"><Sculpture working={working.length} waiting={desk.length} /><small className="fd-label">{longDay(f.today)}</small>
      <h1>{h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"}, <em>Storm.</em></h1>
      <div className="fd-brief" aria-live="polite" key={x?.key ?? "none"}>{loading ? <p>Reading the club’s records.</p> : x ? <><strong>{x.title}</strong><p>{x.why}</p></> : <><strong>Nothing needs you right now.</strong><p>{problem ? "Some records didn’t load, so this may not be everything." : "When something does, it will be here with the facts and a recommendation."}</p></>}</div>
      <div className="fd-row">{x && <button className="fd-go" onClick={() => review(x.key)}>Look at this</button>}<button onClick={capture}>Capture a thought</button></div>
      {l.length > 1 && <div className="fd-turns"><span>{at + 1} of {l.length}</span><button aria-label="The one before" onClick={() => setSlide(at - 1)}>‹</button><button aria-label="The next one" onClick={() => setSlide(at + 1)}>›</button></div>}</section>
    {problem && <p className="fd-note" role="alert">{problem}</p>}
    <Asked f={f} p={p} />
    {notes.map((n) => <article className="fd-note" key={n.id}><div><h3>A note from your assistant</h3><p>{n.title}</p></div><button onClick={() => void f.act.changeWithUndo("shared", n, { done_at: new Date().toISOString() }, "Got it")}>Got it</button></article>)}
    <section className="fd-askline" aria-label="Your chief of staff"><AskBox rows={1} team={team} agent="chief" label="Ask your chief of staff" placeholder="Ask your chief of staff anything" onAsk={() => openAgent("chief")} /><div className="fd-jobs">{agentJobs("chief", team.view).map((j) => <button key={j.label} disabled={team.working("chief") || team.off || team.paused} onClick={() => { void team.ask("chief", j.ask); openAgent("chief"); }}>{j.label}</button>)}</div></section>
    <Tiles f={f} b={b} />
    <div className="fd-two"><div className="fd-stack"><Trend f={f} b={b} />
      <Section title="Your day" action={<button className="fd-text" onClick={() => go("calendar")}>Open the calendar</button>}><p>{day.problem ? "Your classes and clients didn’t load, so this may be missing some." : daySentence(day.list, day.rules)}</p>
        {wrong.length > 0 && <button className="fd-notice" data-tone={wrong[0].tone} onClick={() => go("calendar")}><strong>{wrong[0].title}</strong><small>{wrong.length > 1 ? `And ${plural(wrong.length - 1, "more thing")} to look at.` : wrong[0].why}</small></button>}
        <ol className="fd-agenda">{next.map((e) => <li key={e.id} data-kind={e.kind} data-now={e.start! <= now || undefined}><time>{clock(e.start!)}</time><span><strong>{e.title}</strong><small>{[e.start! <= now ? "Now" : KINDS[e.kind].name, e.who, e.spots != null && `${e.booked} of ${e.spots}`, e.place].filter(Boolean).join(", ")}</small></span></li>)}</ol>{!next.length && timed.length > 0 && <p>Everything on today’s calendar is behind you.</p>}</Section></div>
      <div className="fd-stack"><Section title="Decisions" action={<button className="fd-text" onClick={() => go("decisions")}>{desk.length > limit ? `All ${desk.length}` : "Open them"}</button>}>{l.length ? <ul className="fd-rows">{l.slice(0, 4).map((d) => <li key={d.key}><button onClick={() => review(d.key)}><span><strong>{d.title}</strong><small>{d.from}</small></span><i aria-hidden="true">›</i></button></li>)}</ul> : <p>{loading ? "Looking." : "Nothing is waiting for an answer."}</p>}</Section>
        <Section title="My assistant" action={<button className="fd-text" onClick={() => go("assistant")}>Open</button>}><p>{theirs.length ? `${plural(theirs.length, "thing")} in progress${late ? `, ${late} late` : ""}${stuck ? `, ${stuck} stuck` : ""}.` : "Nothing is with them right now."}{unseen ? ` ${plural(unseen, "new message")}.` : ""}</p>{finished.length > 0 && <p className="fd-soft">Done for you this week: {finished.join(", ")}.</p>}</Section>
        <Section title="Agents" action={<button className="fd-text" onClick={() => go("team")}>Open</button>}><p>{working.length ? `${working.map((a) => a.name).join(", ")} ${working.length === 1 ? "is" : "are"} working now.` : f.data.settings?.paused ? "You paused them." : team.ready.length ? `${plural(team.ready.length, "piece")} of finished work to read.` : "All quiet. They work when you ask."}</p></Section>
        <NextEvents f={f} go={go} /><ClubPulse f={f} team={team} records={today} /></div></div>
    <div className="fd-section"><ClubToday f={f} team={team} records={today} onEdit={onEdit} toCalendar={() => go("calendar")} toEvent={(k) => go("events", k)} /></div>
  </div>;
}
