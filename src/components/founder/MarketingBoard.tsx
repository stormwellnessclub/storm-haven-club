import { useState, type CSSProperties } from "react";
import type { Founder } from "@/hooks/useFounder";
import type { Team } from "@/hooks/useFounderAgents";
import { dayWord, detroitParts, shortDay } from "@/lib/founder";
import { inMarketing, toFill, type AgentKey } from "@/lib/founderAgents";
import { marketingName, type MarketingKey } from "@/lib/founderMarketing";
import { cap } from "./bits";
import { shade, short } from "./marketingLook";

const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);

/** What the team made and how the club is doing. Every figure is read from the club's own records. */
export function MarketingBoard({ f, team, open }: { f: Founder; team: Team; open: (k: AgentKey) => void }) {
  const work = team.runs.filter((r) => inMarketing(r.agent) && r.status === "ready" && r.result).slice(0, 5), events = toFill(team.view).slice(0, 3), mails = [...(team.view.campaigns ?? [])].reverse(), week = team.view.club.week ?? [];
  const [day, setDay] = useState<number | null>(null), W = 640, H = 190, x = (i: number) => (week.length < 2 ? W / 2 : 18 + (i / (week.length - 1)) * (W - 36)), y = (d: (typeof week)[number]) => H - 14 - (d.spots ? d.booked / d.spots : 0) * (H - 40);
  const path = week.map((d, i) => { if (!i) return `M${x(0)} ${y(d)}`; const m = (x(i - 1) + x(i)) / 2; return `C${m} ${y(week[i - 1])} ${m} ${y(d)} ${x(i)} ${y(d)}`; }).join(" "), booked = week.reduce((n, d) => n + d.booked, 0), spots = week.reduce((n, d) => n + d.spots, 0), at = day != null ? week[day] : null;
  return <div className="mk-board">
    <section className="mk-new"><h2>New from your team</h2>
      {work.length ? <ul>{work.map((r) => { const d = r.result!.drafts[0], n = r.result!.drafts.length; return <li key={r.id}><button onClick={() => open(r.agent)} style={shade(r.agent as MarketingKey)}><i className="mk-bead" aria-hidden="true" /><span><strong>{d?.title ?? short(r.ask)}</strong><em>{(r.result!.say || d?.text || "").replace(/\s+/g, " ").slice(0, 150)}</em></span><small>{marketingName(r.agent)}<br />{!r.seen_at ? "New" : n > 1 ? `${n} pieces` : cap(dayWord(detroitParts(r.created_at).date, f.today))}</small></button></li>; })}</ul> : <p>Nothing yet. Give the director a goal and the work appears here.</p>}</section>
    {events.length > 0 && <section className="mk-fill"><h2>Seats to fill</h2><ul>{events.map(({ e, left }) => { const has = left != null && !!e.places, full = has ? pct(e.places! - left!, e.places!) : 0; return <li key={e.key}>
      <svg viewBox="0 0 100 100" role="img" aria-label={has ? `${full} percent full` : "No limit on places"}><circle cx="50" cy="50" r="42" /><circle cx="50" cy="50" r="42" pathLength="100" style={{ "--to": full } as CSSProperties} /><text x="50" y="51">{has ? left : "Open"}</text></svg>
      <strong>{e.title}</strong><small>{cap(dayWord(e.date, f.today))}{has ? `, ${left} of ${e.places} left` : ""}</small></li>; })}</ul></section>}
    {week.length > 1 && <section className="mk-week"><div className="mk-between"><h2>Classes this week</h2><p aria-live="polite">{at ? `${cap(shortDay(at.date))}: ${at.booked} of ${at.spots} places, ${at.classes} classes` : `${pct(booked, spots)}% of places booked`}</p></div>
      <div className="mk-curve" onPointerLeave={() => setDay(null)}><svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="mk-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3d4cf5" stopOpacity=".42" /><stop offset="1" stopColor="#19b8d6" stopOpacity=".04" /></linearGradient></defs><path d={`${path} L${x(week.length - 1)} ${H} L${x(0)} ${H}Z`} fill="url(#mk-area)" /><path className="mk-line" d={path} pathLength="1" /></svg>
        {week.map((d, i) => <button key={d.date} data-on={day === i || undefined} style={{ left: `${(x(i) / W) * 100}%`, "--y": `${(y(d) / H) * 100}%` } as CSSProperties} onPointerEnter={() => setDay(i)} onFocus={() => setDay(i)} onBlur={() => setDay(null)} aria-label={`${shortDay(d.date)}: ${d.booked} of ${d.spots} places booked`}><b><i /></b><span>{shortDay(d.date).split(/[ ,]/)[0]}</span></button>)}</div></section>}
    {mails.length > 0 && <section className="mk-mail"><h2>Your last emails</h2><ul>{mails.map((m) => <li key={m.name + m.date}><p><strong>{m.name}</strong><small>Sent to {m.sent}</small></p>
      <div className="mk-bar"><i style={{ "--w": `${pct(m.opened, m.sent)}%` } as CSSProperties} /><span>{pct(m.opened, m.sent)}% opened</span></div><div className="mk-bar" data-k="click"><i style={{ "--w": `${pct(m.clicked, m.sent)}%` } as CSSProperties} /><span>{pct(m.clicked, m.sent)}% clicked</span></div></li>)}</ul></section>}
  </div>;
}
