import { Link } from "react-router-dom";
import type { Founder } from "@/hooks/useFounder";
import type { Team } from "@/hooks/useFounderAgents";
import type { Campaigns } from "@/hooks/useOffice";
import { dayWord } from "@/lib/founder";
import { agentJobs, agentNow, toFill, type AgentKey } from "@/lib/founderAgents";
import { MARKETING_TEAM } from "@/lib/founderMarketing";
import { AgentMark } from "./AgentMark";
import { cap, PageHead, Section } from "./bits";
import { CampaignDesk } from "./CampaignDesk";
import { WeekBars } from "./ClubToday";
import { AskBox, markState } from "./TeamPage";

const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);
/** The marketing command center: one goal at the top, campaigns in the middle, the specialists and real results below. */
export function MarketingPage({ f, team, c, open, openPiece, records }: { f: Founder; team: Team; c: Campaigns; open: (k: AgentKey) => void; openPiece?: string; records?: (day: string) => void }) {
  const events = toFill(team.view).slice(0, 3), mails = team.view.campaigns ?? [], stop = team.working("marketing") || team.off || team.paused, problem = team.problems.marketing;
  return <div className="fd-page"><PageHead title="Marketing">Give the team a goal. The director finds the idea and hands each specialist their part.</PageHead>
    <section className="fd-section"><AskBox team={team} agent="marketing" label="Give the marketing team a goal" placeholder="Fill the book club, make January feel like Storm" onAsk={() => open("marketing")} /><div className="fd-jobs">{agentJobs("marketing", team.view).filter((j) => !j.needs).slice(0, 4).map((j) => <button key={j.label} disabled={stop} onClick={() => { void team.ask("marketing", j.ask); open("marketing"); }}>{j.label}</button>)}</div>
      {team.off && <p role="alert">Your agents aren’t switched on yet. Campaigns below still work.</p>}{team.paused && <p>Agents are paused.</p>}{problem && <p role="alert">{problem.text} <button className="fd-text" onClick={() => void team.ask("marketing", problem.ask)}>Try again</button></p>}</section>
    <CampaignDesk f={f} team={team} c={c} brand="club" openPiece={openPiece} />
    <Section title="Your specialists"><ul className="fd-crew">{MARKETING_TEAM.map((a) => { const s = markState(team, a.key); return <li key={a.key}><button data-state={s} title={a.does} onClick={() => open(a.key)}><AgentMark k={a.key} size={34} state={s} /><span><strong>{a.name}</strong><small>{s === "working" ? "Working now" : s === "ready" ? "New work to read" : agentNow(a.key, team.view).line}</small></span></button></li>; })}</ul></Section>
    <div className="fd-two">{events.length > 0 && <Section title="Places to fill"><ul className="fd-bars">{events.map(({ e, left }) => <li key={e.key}><div className="fd-between"><strong>{e.title}</strong><small>{cap(dayWord(e.date, f.today))}</small></div>{left != null && e.places ? <><div className="fd-bar"><i style={{ width: `${pct(e.places - left, e.places)}%` }} /></div><small>{e.places - left} of {e.places} taken</small></> : <small>No limit on places</small>}</li>)}</ul></Section>}
      <WeekBars f={f} team={team} records={records} /></div>
    {f.owner && <Section title="How your last emails did">{mails.length ? <ul className="fd-bars">{mails.map((m) => <li key={m.name + m.date}><div className="fd-between"><Link className="fd-text" to="/admin/campaign-studio"><strong>{m.name}</strong></Link><small>Sent to {m.sent}</small></div><div className="fd-bar"><i style={{ width: `${pct(m.opened, m.sent)}%` }} /></div><small>{pct(m.opened, m.sent)}% opened, {pct(m.clicked, m.sent)}% clicked</small></li>)}</ul> : <p>No sent emails have results yet.</p>}<small>From Campaign Studio. Instagram and ad results aren’t connected, so they aren’t shown.</small></Section>}</div>;
}
