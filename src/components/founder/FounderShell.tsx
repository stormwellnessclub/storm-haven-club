import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Banknote, CalendarDays, Clapperboard, HeartPulse, House, ListTodo, Megaphone, Menu, PenLine, Scale, Settings, Sparkles, Ticket, UserRound, type LucideIcon } from "lucide-react";
import { useFounder } from "@/hooks/useFounder";
import { useTeam, useWaiting } from "@/hooks/useFounderAgents";
import { useFounderWork } from "@/hooks/useFounderWork";
import { useCampaigns, useCases, useMemory, useThoughts, useThreads } from "@/hooks/useOffice";
import { agentName, DEPARTMENTS, inMarketing, teamFor, type AgentKey, type Waiting } from "@/lib/founderAgents";
import { isRecord, type RecordKey } from "@/lib/founderRecords";
import { forgetPlace, readPlace, restoreHeight, savePlace } from "@/lib/founderReturn";
import { usePrivacy } from "@/hooks/useFounderCalendar";
import { useProblemWatch } from "@/hooks/useFounderRecords";
import { HealthPage } from "./HealthPage";
import { RecordsPanel, type Ask } from "./RecordsPanel";
import { isLate, type Action, type PageKey, type Side } from "@/lib/founder";
import { ItemSheet, Sheet, type Editing } from "./bits";
import { TeamAccess } from "./TeamAccess";
import { StormLogo } from "./StormLogo";
import { OverviewPage } from "./OverviewPage";
import { MyCalendar } from "./MyCalendar";
import { CaptureBox, InboxPage } from "./InboxPage";
import { DecisionsPage, deskItems, Review } from "./DecisionsPage";
import { ListPage } from "./ListPage";
import { EventsPage } from "./EventsPage";
import { BrandPage } from "./BrandPage";
import { CampaignDesk } from "./CampaignDesk";
import { AssistantPage } from "./AssistantPage";
import { Thread } from "./Thread";
import { PayrollPage } from "./PayrollPage";
import { AgentDesk, AgentsPage } from "./TeamPage";
import { MarketingPage } from "./MarketingPage";
import { QuickActions, type Quick } from "./QuickActions";

const ICON: Record<PageKey, LucideIcon> = { today: House, inbox: PenLine, decisions: Scale, team: Sparkles, events: Ticket, assistant: UserRound, brand: Clapperboard, payroll: Banknote, calendar: CalendarDays, list: ListTodo, marketing: Megaphone, settings: Settings, health: HeartPulse };
const Icon = ({ k }: { k: PageKey }) => { const I = ICON[k]; return <I size={18} strokeWidth={1.5} aria-hidden />; };

type Props = { side: Side; assistantSet: boolean; refreshStatus: () => void };
/** What is waiting at the club is read for the owner only. */
export function FounderShell(p: Props) { return p.side === "owner" ? <OwnerShell {...p} /> : <Shell {...p} waiting={null} />; }
function OwnerShell(p: Props) { return <Shell {...p} waiting={useWaiting()} />; }

function Shell({ side, assistantSet, refreshStatus, waiting }: Props & { waiting: Waiting | null }) {
  const [params, setParams] = useSearchParams(), asked = params.get("page") as PageKey | null, asking = params.get("agent"), f = useFounder(side), team = useTeam(f, waiting, asked === "marketing" || (!!asking && inMarketing(asking))), ready = useFounderWork(f, team), cases = useCases(f), thoughts = useThoughts(f), threads = useThreads(f), taught = useMemory(f), campaigns = useCampaigns(f), privacy = usePrivacy(f), nav = useNavigate();
  const [editing, setEditing] = useState<Editing | null>(null), [menu, setMenu] = useState(false), [quick, setQuick] = useState(false), [capture, setCapture] = useState(false), [reviewing, setReviewing] = useState<string | null>(null), [thread, setThread] = useState<string | null>(null), main = useRef<HTMLElement>(null);
  const owner = side === "owner", d = f.data, today = f.today, desk = useMemo(() => deskItems(cases, ready, d.shared, owner), [cases, ready, d.shared, owner]);
  const mineDue = d.mine.filter((x) => x.kind === "task" && !x.done_at && x.item_date && x.item_date <= today).length;
  const late = d.shared.filter((x) => x.assigned === "assistant" && x.kind === "task" && isLate(x, today)).length, hot = d.shared.filter((x) => x.kind === "event" && x.event_key && x.urgent && !x.done_at).length, unseen = threads.unseen(), n = (x: number, w = "") => (x ? `${x}${w}` : "");
  const pages: { key: PageKey; label: string; badge?: string; small?: boolean }[] = owner
    ? [{ key: "today", label: "Overview" }, { key: "calendar", label: "Calendar", badge: n(privacy.asked.length, " asked") }, { key: "inbox", label: "Thought inbox", badge: n(thoughts.open.length) }, { key: "decisions", label: "Decisions", badge: n(desk.length) }, { key: "team", label: "Agents", badge: n(team.ready.length, " new") }, { key: "marketing", label: "Marketing" }, { key: "assistant", label: "My assistant", badge: unseen ? `${unseen} new` : n(late, " late") }, { key: "brand", label: "Personal brand" },
      { key: "events", label: "Events", badge: n(hot, " urgent"), small: true }, { key: "payroll", label: "Payroll", small: true }, { key: "list", label: "My list", badge: n(mineDue), small: true }, { key: "settings", label: "Settings", small: true }, { key: "health", label: "System health", small: true }]
    : [{ key: "assistant", label: "Today", badge: unseen ? `${unseen} new` : n(late, " late") }, { key: "team", label: "Agents", badge: n(team.ready.length, " new") }, { key: "marketing", label: "Marketing" }, { key: "events", label: "Events", badge: n(hot, " urgent") }].filter((p) => p.key === "assistant" || f.may(({ team: "agents", marketing: "marketing", events: "events" } as const)[p.key as "team"], "view")) as { key: PageKey; label: string; badge?: string; small?: boolean }[];
  const page = pages.some((p) => p.key === asked) ? asked! : pages[0].key, focus = params.get("event") ?? undefined, agent = page === "team" && (teamFor(side).some((a) => a.key === asking) || (asking && inMarketing(asking))) ? (asking as AgentKey) : null;
  const go = useCallback((p: PageKey, event?: string) => { setParams(event ? { page: p, event } : { page: p }); setMenu(false); }, [setParams]);
  const openAgent = useCallback((k: AgentKey) => { setParams({ page: "team", agent: k }); setMenu(false); window.scrollTo(0, 0); }, [setParams]);
  /* A number's records live in the address, so opening one and coming back finds the same list, days and search. */
  const listed = params.get("records"), isDay = (d: string | null) => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d), ask: Ask | null = owner && isRecord(listed) ? { what: listed, from: isDay(params.get("from")) ? params.get("from")! : today, to: isDay(params.get("to")) ? params.get("to")! : isDay(params.get("from")) ? params.get("from")! : today, find: params.get("find") ?? undefined } : null;
  const setAsk = useCallback((a: Ask | null, replace = false) => setParams((old) => { const p = new URLSearchParams(old); for (const k of ["records", "from", "to", "find"]) p.delete(k); if (a) { p.set("records", a.what); p.set("from", a.from); p.set("to", a.to); if (a.find) p.set("find", a.find); } return p; }, { replace }), [setParams]);
  const records = useCallback((what: RecordKey, from: string, to: string) => setAsk({ what, from, to }), [setAsk]);
  useProblemWatch(owner);
  /* Keeps the owner's place while they are away in a record. */
  const loc = useLocation(), place = useRef(readPlace()), at = `${loc.pathname}${loc.search}`, spot = useRef({ url: at, y: 0 });
  spot.current.url = at;
  useEffect(() => { if (!owner) return; const see = () => { spot.current.y = window.scrollY; }; addEventListener("scroll", see, { passive: true }); return () => { removeEventListener("scroll", see); savePlace({ ...spot.current }); }; }, [owner]);
  useEffect(() => { if (f.loading || !place.current) return; const p = place.current; place.current = null; forgetPlace(); if (p.url === at) return restoreHeight(p.y); }, [f.loading]); // eslint-disable-line react-hooks/exhaustive-deps
  const onAction = (a: Action) => (a.do === "open" ? go(a.page, a.event) : a.do === "link" ? nav(a.to) : void f.run(a));
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } if (!focus) window.scrollTo(0, 0); main.current?.focus({ preventScroll: true }); }, [page, agent]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(false); if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setQuick((q) => !q); } }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, []);
  const now = desk.find((x) => x.key === reviewing), talk = d.shared.find((x) => x.id === thread), openThread = (id: string) => (d.shared.some((x) => x.id === id) ? setThread(id) : go("assistant"));
  const openPlaced = (table: string | null, id: string | null) => { if (table === "shared" && id) openThread(id); else if (table === "campaign") go(campaigns.plans.find((p) => p.id === id)?.brand === "durant" ? "brand" : "marketing"); else if (table === "run") go("team"); else { const x = d.mine.find((m) => m.id === id); if (x) setEditing({ table: "mine", item: x }); else go("list"); } };
  const actions: Quick[] = [
    ...(owner ? [{ label: "Capture a thought", hint: "Type or speak", run: () => setCapture(true) }, { label: "Add to my calendar", hint: "Work, training or time for you", run: () => setEditing({ table: "mine", item: { title: "", item_date: today } }) }, { label: "Protect some time", hint: "Keep an hour for yourself", run: () => setEditing({ table: "mine", item: { title: "Protected time", item_date: today, minutes: 60, life: "protected" } }) }] : []),
    { label: owner ? "Give my assistant something" : "Add a task", hint: "They see it right away", run: () => setEditing({ table: "shared", item: { title: "", assigned: "assistant" } }) },
    ...pages.map((p) => ({ label: p.label, hint: p.badge ? `Open, ${p.badge}` : "Open", run: () => go(p.key) })),
    ...DEPARTMENTS.flatMap((x) => x.agents).filter((k) => inMarketing(k) || teamFor(side).some((a) => a.key === k)).map((k) => ({ label: agentName(k), hint: "Open this agent", run: () => openAgent(k) })),
  ];
  const phone: PageKey[] = owner ? ["today", "calendar", "inbox", "decisions"] : ["assistant", "team", "marketing", "events"], loading = cases.loading || ready.loading, problem = cases.error || ready.error ? "Some records didn’t load, so a decision may be missing." : null;
  const body = () => {
    if (agent) return <AgentDesk key={agent} f={f} team={team} agent={agent} c={campaigns} taught={taught} open={openAgent} back={() => go("team")} />;
    if (page === "today") return <OverviewPage f={f} team={team} desk={desk} loading={loading} problem={problem} threads={threads} finished={ready.finished} go={go} onEdit={setEditing} review={setReviewing} capture={() => setCapture(true)} openAgent={openAgent} records={records} p={privacy} />;
    if (page === "calendar") return <MyCalendar f={f} c={campaigns} p={privacy} go={go} onEdit={setEditing} />;
    if (page === "inbox") return <InboxPage f={f} t={thoughts} team={team} open={openPlaced} />;
    if (page === "decisions") return <DecisionsPage f={f} desk={desk} cases={cases} ready={ready} loading={loading} review={setReviewing} onThread={openThread} />;
    if (page === "team") return <AgentsPage f={f} team={team} taught={taught} writing={owner ? ready.writing : undefined} open={openAgent} />;
    if (page === "marketing") return <MarketingPage f={f} team={team} c={campaigns} open={openAgent} openPiece={focus} records={owner ? (d) => records("classes", d, d) : undefined} />;
    if (page === "health") return <HealthPage f={f} team={team} records={records} openAgent={openAgent} />;
    if (page === "list") return <ListPage f={f} onEdit={setEditing} />;
    if (page === "events") return <EventsPage f={f} onEdit={setEditing} focus={focus} />;
    if (page === "brand") return <BrandPage f={f}><CampaignDesk f={f} team={team} c={campaigns} brand="durant" openPiece={focus} /></BrandPage>;
    if (page === "payroll") return <PayrollPage f={f} />;
    if (page === "settings") return <TeamAccess refresh={refreshStatus} />;
    return <AssistantPage f={f} team={team} threads={threads} onThread={setThread} desk={openAgent} onEdit={setEditing} go={go} />;
  };
  const link = (p: (typeof pages)[number]) => <button key={p.key} aria-current={p.key === page ? "page" : undefined} onClick={() => go(p.key)}><Icon k={p.key} /><span>{p.label}</span>{p.badge && <b>{p.badge}</b>}</button>;
  return <div className="fd" data-page={page}><aside className="fd-menu" data-open={menu || undefined} id="fd-menu"><p className="fd-brand"><StormLogo width={140} /><span>{owner ? "Founder’s Office" : "Assistant’s desk"}</span></p>
      <nav aria-label="Dashboard">{pages.filter((p) => !p.small).map(link)}{owner && <div className="fd-less">{pages.filter((p) => p.small).map(link)}</div>}</nav>
      <div className="fd-foot">{owner ? <><button onClick={() => go("settings")}>{assistantSet ? "Team access" : "Invite my assistant"}</button><Link to="/admin/operations">Staff duties</Link><Link to="/admin">Back to admin</Link></> : <Link to="/executive-assistant">Back to my office</Link>}</div></aside>
    {menu && <button className="fd-shade" aria-label="Close the menu" onClick={() => setMenu(false)} />}
    <main ref={main} tabIndex={-1}><div className="fd-top"><button onClick={() => setQuick(true)} aria-keyshortcuts="Meta+K Control+K">Quick actions <kbd>⌘K</kbd></button>{owner && <button className="fd-go" onClick={() => setCapture(true)}>Capture</button>}</div>
      {f.loading ? <div className="fd-page"><p role="status">Opening your office.</p></div> : f.error ? <div className="fd-page"><h1>That didn’t open</h1><p role="alert">{(f.error as Error).message}</p><button className="fd-go fd-start" onClick={f.retry}>Try again</button></div> : body()}</main>
    <nav className="fd-phone" aria-label="Quick menu">{pages.filter((p) => phone.includes(p.key)).map((p) => <button key={p.key} aria-current={p.key === page ? "page" : undefined} onClick={() => go(p.key)}><Icon k={p.key} />{p.key === "inbox" ? "Thoughts" : p.label}</button>)}<button aria-expanded={menu} aria-controls="fd-menu" onClick={() => setMenu(!menu)}><Menu size={18} strokeWidth={1.5} aria-hidden />More</button></nav>
    {ask && <RecordsPanel key={ask.what} f={f} ask={ask} set={(a) => setAsk(a, true)} onClose={() => setAsk(null, true)} />}
    {capture && <Sheet title="What’s on your mind?" onClose={() => setCapture(false)}><CaptureBox f={f} t={thoughts} auto onKept={() => { setCapture(false); go("inbox"); }} /></Sheet>}
    {quick && <QuickActions list={actions} keep={owner ? (w) => thoughts.capture(w, false).then((ok) => { if (ok) go("inbox"); return ok; }) : undefined} ask={team.off || team.paused || team.working("chief") ? undefined : (w) => { void team.ask("chief", w); openAgent("chief"); }} onClose={() => setQuick(false)} />}
    {now && <Review key={now.key} f={f} x={now} cases={cases} ready={ready} taught={taught} onAction={onAction} onThread={openThread} onClose={() => setReviewing(null)} />}
    {talk && <Thread key={talk.id} f={f} x={talk} threads={threads} onEdit={(e) => { setThread(null); setEditing(e); }} onClose={() => setThread(null)} />}
    {editing && <ItemSheet f={f} editing={editing} onClose={() => setEditing(null)} />}</div>;
}
