import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { Founder } from "@/hooks/useFounder";
import type { Team } from "@/hooks/useFounderAgents";
import { useHealth } from "@/hooks/useFounderRecords";
import { addDays, clock, dayWord, detroitParts, plural } from "@/lib/founder";
import { agentName, type AgentKey } from "@/lib/founderAgents";
import { CHECKS_HEALTH, DEPARTMENTS_HEALTH, HEALTH_STATE, healthLine, LINKS_HEALTH, RECORDS, type HealthPart, type RecordKey } from "@/lib/founderRecords";
import { cap, PageHead, Section } from "./bits";

/** Whether every part of the club still reaches this dashboard. Owner only; the database refuses anyone else. */
export function HealthPage({ f, team, records, openAgent }: { f: Founder; team: Team; records: (k: RecordKey, from: string, to: string) => void; openAgent: (k: AgentKey) => void }) {
  const q = useHealth(), qc = useQueryClient(), h = q.data, by = new Map(h?.parts.map((p) => [p.key, p])), when = (iso: string | null) => { if (!iso) return null; const p = detroitParts(iso); return `${dayWord(p.date, f.today)} at ${clock(p.minutes)}`; };
  const stuck = qc.getQueryCache().findAll({ queryKey: ["founder"] }).filter((x) => x.state.status === "error" && x.queryKey[1] !== "health"), agents = h?.parts.filter((p) => p.key.startsWith("agent:")) ?? [];
  const State = ({ p }: { p: HealthPart }) => <em data-state={p.state}>{HEALTH_STATE[p.state]}</em>;
  const Part = ({ k }: { k: RecordKey }) => { const p = by.get(k), r = RECORDS[k]; if (!p) return null; const week = r.dated ? "in the last 7 days" : "right now";
    return <li><button onClick={() => records(k, r.dated ? addDays(f.today, -6) : f.today, f.today)}><span><strong>{r.name}</strong><small>{p.state === "error" ? "This couldn’t be read." : [p.n != null && `${p.n.toLocaleString("en-US")} ${week}`, p.last && `latest ${when(p.last)}`].filter(Boolean).join(", ")}{p.state === "look" && k === "money" ? ". Sales have not updated from Stripe in over a day" : p.state === "look" && p.quiet ? `. Usually there is something new within ${plural(p.quiet, "day")}` : ""}</small></span><State p={p} /><i aria-hidden="true">›</i></button></li>; };
  return <div className="fd-page fd-narrow"><PageHead title="System health" action={<button className="fd-go" disabled={q.isFetching} onClick={() => void q.refetch().then((r) => { if (r.isSuccess) toast("Checked just now"); })}>{q.isFetching ? "Checking" : "Check again"}</button>}>{h ? healthLine(h) : q.isError ? "The check itself didn’t run." : "Checking every part of the club."}</PageHead>
    {q.isError && <p role="alert">{(q.error as Error).message} <button className="fd-text" onClick={() => void q.refetch()}>Try again</button></p>}
    {(stuck.length > 0 || !!h?.problems.length) && <Section title="Things that did not open"><ul className="fd-plain">{stuck.map((x) => <li key={x.queryHash}><strong>{cap(String(x.queryKey[1]).replace(/-/g, " "))} isn’t loading right now</strong><small>{(x.state.error as Error | null)?.message}</small><button className="fd-text" onClick={() => void x.fetch().catch(() => undefined).then(() => q.refetch())}>Try it again</button></li>)}
      {h?.problems.map((x, i) => <li key={i}><strong>{cap(x.what)}: {x.where}</strong><small>{cap(when(x.at) ?? "")}</small></li>)}</ul></Section>}
    {h && <>
      <Section title="Do the records agree?"><ul className="fd-plain">{h.checks.map((c) => { const w = CHECKS_HEALTH[c.key]; return w && <li key={c.key}><strong>{c.n == null ? `Not checked: ${w.good.toLowerCase()}` : c.n ? w.bad(c.n) : w.good}</strong>{(c.n == null || c.n > 0) && <small>{c.n == null ? c.why : w.help}{c.n != null && c.key !== "visits_twice" ? " From the last four weeks." : ""}</small>}</li>; })}</ul></Section>
      <Section title="Departments"><div className="fd-health">{DEPARTMENTS_HEALTH.map((d) => <div key={d.name}><h3>{d.name}</h3><ul className="fd-rows">{d.keys.map((k) => <Part key={k} k={k} />)}</ul></div>)}</div></Section>
      <Section title="Connections"><ul className="fd-rows">{Object.entries(LINKS_HEALTH).map(([k, w]) => { const p = by.get(k); return p && <li key={k}><div><span><strong>{w.name}</strong><small>{p.state === "error" ? "This couldn’t be read." : [p.n != null && `${plural(p.n, w.what)} in the last 7 days`, p.bad ? `${p.bad} failed` : null, p.last && `latest ${when(p.last)}`].filter(Boolean).join(", ") || "Nothing recorded yet."}</small></span><State p={p} /></div></li>; })}
        <li><div><span><strong>Instagram, ads and Google</strong><small>No account is connected, so nothing from them is shown anywhere here.</small></span><em data-state="empty">Not set up</em></div></li></ul></Section>
      <Section title="Agents">{team.off && <p role="alert">The agents couldn’t be reached.</p>}<ul className="fd-rows">{agents.map((p) => { const k = p.key.slice(6) as AgentKey; return <li key={p.key}><button onClick={() => openAgent(k)}><span><strong>{agentName(k)}</strong><small>{p.last ? `${plural(p.n ?? 0, "job")} in the last 7 days${p.bad ? `, ${p.bad} failed` : ""}, latest ${when(p.last)}` : "Has not been asked for anything yet."}{p.why ? ` The last one failed: ${p.why}` : ""}</small></span><State p={p} /><i aria-hidden="true">›</i></button></li>; })}</ul></Section>
      <small>Checked {when(h.at)}. This page only reads; it never changes a record.</small></>}
  </div>;
}
