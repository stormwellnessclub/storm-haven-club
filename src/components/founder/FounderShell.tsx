import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Banknote, CalendarDays, CircleCheck, Clapperboard, ListTodo, Megaphone, Menu, Sparkles, Ticket, UserRound, UsersRound, type LucideIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useFounder } from "@/hooks/useFounder";
import { useTeam, useWaiting } from "@/hooks/useFounderAgents";
import { useFounderWork } from "@/hooks/useFounderWork";
import { inMarketing, teamFor, type AgentKey, type Waiting } from "@/lib/founderAgents";
import { isLate, type PageKey, type Side } from "@/lib/founder";
import { ItemSheet, Sheet, type Editing } from "./bits";
import { ReadyPage } from "./ReadyPage";
import { CalendarPage } from "./CalendarPage";
import { ListPage } from "./ListPage";
import { EventsPage } from "./EventsPage";
import { BrandPage } from "./BrandPage";
import { AssistantPage } from "./AssistantPage";
import { PayrollPage } from "./PayrollPage";
import { TeamPage } from "./TeamPage";
import { MarketingPage } from "./MarketingPage";

function AssistantSheet({ onClose, refresh }: { onClose: () => void; refresh: () => void }) {
  const db = supabase as any, [saving, setSaving] = useState(""), [problem, setProblem] = useState("");
  const staff = useQuery({ queryKey: ["founder", "staff"], queryFn: async () => { const { data, error } = await db.rpc("founder_staff_options"); if (error) throw new Error(error.message); return data as { user_id: string; name: string; is_assistant: boolean }[]; } });
  const choose = async (id: string | null) => { setSaving(id ?? "none"); setProblem(""); const { error } = await db.rpc("founder_set_assistant", { p_user: id }); if (error) setProblem(error.message); else { await staff.refetch(); refresh(); } setSaving(""); };
  return <Sheet title="Assistant access" about="Choose your assistant’s staff login. They open this same page and see only the shared side: never your list, your brand or payroll." onClose={onClose}>
    {staff.isLoading && <p>Loading your staff.</p>}{(staff.error || problem) && <p role="alert">{problem || (staff.error as Error).message}</p>}
    <ul className="fd-plain fd-staff">{staff.data?.map((p) => <li key={p.user_id} className="fd-between"><strong>{p.name || "No name on file"}</strong>{p.is_assistant ? <button disabled={!!saving} onClick={() => void choose(null)}>Remove access</button> : <button disabled={!!saving} onClick={() => void choose(p.user_id)}>{saving === p.user_id ? "Saving" : "Choose"}</button>}</li>)}</ul>
    <p>Not listed? Add a staff login in <Link to="/admin/staff-roles">Staff Management</Link> first.</p></Sheet>;
}

const ICON: Partial<Record<PageKey, LucideIcon>> = { today: CircleCheck, team: Sparkles, events: Ticket, assistant: UserRound, brand: Clapperboard, payroll: Banknote, calendar: CalendarDays, list: ListTodo, marketing: Megaphone };
const Icon = ({ k }: { k: PageKey }) => { const I = ICON[k] ?? UsersRound; return <I size={19} strokeWidth={1.6} aria-hidden />; };

type Props = { side: Side; assistantSet: boolean; refreshStatus: () => void };
/** What is waiting at the club is read for the owner only. */
export function FounderShell(p: Props) { return p.side === "owner" ? <OwnerShell {...p} /> : <Shell {...p} waiting={null} />; }
function OwnerShell(p: Props) { return <Shell {...p} waiting={useWaiting()} />; }

function Shell({ side, assistantSet, refreshStatus, waiting }: Props & { waiting: Waiting | null }) {
  const [params, setParams] = useSearchParams(), f = useFounder(side), team = useTeam(f, waiting, params.get("page") === "marketing"), ready = useFounderWork(f, team), nav = useNavigate(), [editing, setEditing] = useState<Editing | null>(null), [access, setAccess] = useState(false), [menu, setMenu] = useState(false), main = useRef<HTMLElement>(null);
  const owner = side === "owner", d = f.data, today = f.today;
  const mineDue = d.mine.filter((x) => x.kind === "task" && !x.done_at && x.item_date && x.item_date <= today).length + d.shared.filter((x) => x.assigned === "owner" && x.kind !== "note" && !x.done_at && x.item_date && x.item_date <= today && (x.kind === "task" || x.event_key)).length;
  const rayLate = d.shared.filter((x) => x.assigned === "assistant" && x.kind === "task" && isLate(x, today)).length, hot = d.shared.filter((x) => x.kind === "event" && x.event_key && x.urgent && !x.done_at).length;
  const fresh = (m: boolean) => team.ready.filter((r) => inMarketing(r.agent) === m).length;
  const pages: { key: PageKey; label: string; badge?: string }[] = owner
    ? [{ key: "today", label: "Ready for you", badge: ready.work.length ? String(ready.work.length) : "" }, { key: "team", label: "Your team", badge: fresh(false) ? `${fresh(false)} new` : "" }, { key: "marketing", label: "Marketing", badge: fresh(true) ? `${fresh(true)} new` : "" }, { key: "events", label: "Events", badge: hot ? `${hot} urgent` : "" }, { key: "assistant", label: "Assistant", badge: rayLate ? `${rayLate} late` : "" }, { key: "brand", label: "My brand" }, { key: "payroll", label: "Payroll" }, { key: "calendar", label: "Calendar" }, { key: "list", label: "My list", badge: mineDue ? String(mineDue) : "" }]
    : [{ key: "assistant", label: "Today", badge: rayLate ? `${rayLate} late` : "" }, { key: "team", label: "Your team", badge: fresh(false) ? `${fresh(false)} ready` : "" }, { key: "marketing", label: "Marketing", badge: fresh(true) ? `${fresh(true)} ready` : "" }, { key: "calendar", label: "Calendar" }, { key: "events", label: "Events", badge: hot ? `${hot} urgent` : "" }];
  const asked = params.get("page") as PageKey | null, page = pages.some((p) => p.key === asked) ? asked! : pages[0].key, focus = params.get("event") ?? undefined;
  const go = useCallback((p: PageKey, event?: string) => { setParams(event ? { page: p, event } : { page: p }); setMenu(false); }, [setParams]);
  const desk = useCallback((k: AgentKey) => { setParams({ page: inMarketing(k) ? "marketing" : "team", agent: k }); setMenu(false); window.scrollTo(0, 0); }, [setParams]);
  const agent = teamFor(side).find((a) => a.key === params.get("agent"))?.key ?? "chief";
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } if (!focus) window.scrollTo(0, 0); main.current?.focus({ preventScroll: true }); }, [page]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!menu) return; const k = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, [menu]);
  const lights = d.now.minutes / 60, hour = lights < 5 || lights >= 20 ? "night" : lights < 10 ? "dawn" : lights < 16 ? "day" : "dusk", [glow, setGlow] = useState(0);
  const phone = owner ? ["today", "team", "events", "assistant"] : ["assistant", "team", "calendar", "events"];
  if (page === "marketing" && !f.loading && !f.error) { const k = params.get("agent") ?? ""; return <MarketingPage f={f} team={team} agent={inMarketing(k) ? k : null} open={desk} close={() => go("marketing")} back={() => go(owner ? "today" : "assistant")} />; }
  return <div className="fd" data-hour={hour} data-page={page}><div className="fd-light" aria-hidden="true" key={`light-${glow}`} data-glow={glow || undefined}><div><i /><i /><i /></div></div><aside className="fd-menu" data-open={menu || undefined} id="fd-menu"><p className="fd-brand">Founder dashboard</p>
      <nav aria-label="Dashboard">{pages.map((p) => <button key={p.key} aria-current={p.key === page ? "page" : undefined} onClick={() => go(p.key)}><Icon k={p.key} /><span>{p.label}</span>{p.badge && <b>{p.badge}</b>}</button>)}</nav>
      <div className="fd-foot">{owner && <button onClick={() => { setMenu(false); setAccess(true); }}>{assistantSet ? "Assistant access" : "Give assistant access"}</button>}<Link to="/admin/operations">Staff duties</Link><Link to="/admin">Back to admin</Link></div></aside>
    {menu && <button className="fd-shade" aria-label="Close the menu" onClick={() => setMenu(false)} />}
    <main ref={main} tabIndex={-1}>{f.loading ? <div className="fd-page"><p role="status">Opening your dashboard.</p></div> : f.error ? <div className="fd-page"><h1>That didn’t open</h1><p role="alert">{(f.error as Error).message}</p><button className="fd-go" onClick={f.retry}>Try again</button></div>
      : page === "today" ? <ReadyPage onYes={() => setGlow((n) => n + 1)} f={f} team={team} ready={ready} desk={desk} go={go} onEdit={setEditing} onLink={(to) => nav(to)} /> : page === "team" ? <TeamPage f={f} team={team} agent={agent} open={desk} /> : page === "calendar" ? <CalendarPage f={f} go={go} onEdit={setEditing} /> : page === "list" ? <ListPage f={f} onEdit={setEditing} /> : page === "events" ? <EventsPage f={f} onEdit={setEditing} focus={focus} /> : page === "brand" ? <BrandPage f={f} /> : page === "payroll" ? <PayrollPage f={f} /> : <AssistantPage f={f} team={team} desk={desk} onEdit={setEditing} go={go} />}</main>
    <nav className="fd-phone" aria-label="Quick menu">{pages.filter((p) => phone.includes(p.key)).map((p) => <button key={p.key} aria-current={p.key === page ? "page" : undefined} onClick={() => go(p.key)}><Icon k={p.key} />{p.key === "team" ? "Team" : p.key === "today" ? "Ready" : p.label}</button>)}<button aria-expanded={menu} aria-controls="fd-menu" onClick={() => setMenu(!menu)}><Menu size={19} strokeWidth={1.6} aria-hidden />More</button></nav>
    {editing && <ItemSheet f={f} editing={editing} onClose={() => setEditing(null)} />}{access && <AssistantSheet onClose={() => setAccess(false)} refresh={refreshStatus} />}</div>;
}
