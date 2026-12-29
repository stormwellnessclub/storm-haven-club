import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { founderDb, viewingAsAssistant } from "@/lib/founderClient";
import { Link, Navigate, useLocation, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { NoIndex } from "@/components/seo/NoIndex";
import { useFounder, useFounderStatus } from "@/hooks/useFounder";
import { useThreads } from "@/hooks/useOffice";
import { longDay } from "@/lib/founder";
import { StormLogo } from "@/components/founder/StormLogo";
import { NewTask } from "@/components/assistant/NewTask";
import { TodayPage } from "@/components/assistant/TodayPage";
import { CalendarPage } from "@/components/assistant/CalendarPage";
import { useCalendarNews } from "@/hooks/useFounderCalendar";
import { WorkPage } from "@/components/assistant/WorkPage";
import "@/components/assistant/assistant.css";

/** The other pages are listed so the plan is visible; each becomes a link when it is built. */
const NEXT: [string, string][] = [
  ["Storm’s office", "M3 7H21V20H3ZM8 7V4H16V7M3 12H21M12 11V14"],
  ["Events", "M12 2L15 9L22 10L17 15L18 22L12 18L6 22L7 15L2 10L9 9Z"], ["Creative studio", "M12 2Q13 11 22 12Q13 13 12 22Q11 13 2 12Q11 11 12 2M4 3V8M2 5H7"],
  ["Messages", "M3 4H21V17H11L5 21V17H3ZM8 9H16M8 13H13"], ["Mentor & guides", "M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20"],
];
const BUILT = [["today", "Today", "M3 11L12 3L21 11V21H15V14H9V21H3Z"], ["work", "My work", "M3 6H13M3 12H12M3 18H9M13 17L16 20L22 12"], ["calendar", "Calendar", "M3 5H21V21H3ZM3 10H21M8 3V7M16 3V7M8 14H10M14 14H16"]] as const;
const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;

/** Opens only for the assistant the owner chose. The database decides who that is; this page only follows it. */
export default function ExecutiveAssistant() {
  const { user, loading, authReady, signOut } = useAuth(), location = useLocation(), status = useFounderStatus(), qc = useQueryClient();
  // A pause or a removal reaches an open page at once. The database has already closed by then; this closes the screen.
  useEffect(() => {
    if (!user) return;
    const ch = supabase.channel(`founder-access-${user.id}`).on("postgres_changes", { event: "*", schema: "public", table: "founder_access" }, () => { void qc.invalidateQueries({ queryKey: ["founder"] }); });
    ch.subscribe(); return () => { void supabase.removeChannel(ch); };
  }, [user, qc]);
  if (authReady && !loading && !user) return <Navigate to="/auth" state={{ from: location }} replace />;
  if (status.data?.side === "assistant") return <><NoIndex /><Office name={status.data.name} signOut={() => void signOut()} /></>;
  return <div className="ea ea-skin ea-gate"><NoIndex /><main>
    {loading || !authReady || status.isLoading ? <p role="status">Opening your office.</p>
      : status.isError ? <><h1>That didn’t open</h1><p role="alert">{(status.error as Error).message}</p><button className="ea-cta" onClick={() => void status.refetch()}>Try again</button></>
      : status.data?.suspended ? <><h1>Your access is paused</h1><p>Storm has paused this office for now. Nothing you shared is lost.</p><button className="ea-button" onClick={() => void signOut()}>Sign out</button></>
      : status.data?.side === "owner" ? <><h1>This is your assistant’s page</h1><p>To see what they see, use View as Assistant in your Settings.</p><Link className="ea-button" to="/admin/founder?page=settings">Open Settings</Link></>
      : <><h1>This page is private</h1><p>It opens only for the assistant Storm has chosen.</p></>}
  </main></div>;
}

function Office({ signOut, name }: { signOut: () => void; name?: string | null }) {
  const f = useFounder("assistant"), threads = useThreads(f), unseen = threads.unseen();
  const [still, setStill] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches), [adding, setAdding] = useState(false);
  const [params, setParams] = useSearchParams(), sees = f.may("calendar", "view"), asked = params.get("page"), page = asked === "work" ? "work" : asked === "calendar" && sees ? "calendar" : "today";
  useCalendarNews(sees);
  const go = (k: string) => { const p = new URLSearchParams(params); if (k === "today") p.delete("page"); else p.set("page", k); setParams(p); setAdding(false); scrollTo({ top: 0 }); };
  useEffect(() => { if (!viewingAsAssistant) void founderDb.rpc("founder_seen"); }, []);
  return <div className="ea ea-skin">
    {viewingAsAssistant && <p className="ea-looking" role="status">You are looking at your assistant’s page, with their permissions. Nothing can be changed from here. <a href="/admin/founder?page=settings">Back to Settings</a></p>}
    <aside className="ea-side"><StormLogo /><small>Executive Office</small>
      <nav aria-label="Executive Office">{BUILT.filter(([k]) => k !== "calendar" || sees).map(([k, name, d]) => <button key={k} aria-current={page === k ? "page" : undefined} onClick={() => go(k)}><Icon d={d} />{name}{k === "today" && unseen > 0 && <b aria-label={`${unseen} new messages`}>{unseen}</b>}</button>)}
        {NEXT.map(([name, d]) => <span key={name}><Icon d={d} />{name}</span>)}<p>These pages are still being built.</p></nav>
      <div className="ea-me">{name && <span className="ea-dim">{name}</span>}{!viewingAsAssistant && <button onClick={signOut}>Sign out</button>}</div></aside>
    <div className="ea-wrap"><header className="ea-top ea-flex"><span className="ea-dim">{longDay(f.today)}, Detroit</span><div className="ea-actions">{page === "today" && <button aria-pressed={still} onClick={() => setStill(!still)}>{still ? "Play motion" : "Pause motion"}</button>}{f.may("tasks") && <button className="ea-cta" onClick={() => setAdding(true)}>＋ New task</button>}</div></header>
      <main>{f.loading ? <p role="status">Opening your day.</p> : f.error ? <><h1>That didn’t open</h1><p role="alert">{(f.error as Error).message}</p><button className="ea-cta" onClick={() => void f.retry()}>Try again</button></>
        : <>{(f.clubError || threads.error) && <p role="alert">Some records didn’t load, so something may be missing. <button className="ea-link" onClick={() => void f.retry()}>Try again</button></p>}{page === "work" ? <WorkPage f={f} threads={threads} adding={adding} onAdded={() => setAdding(false)} /> : page === "calendar" ? <><CalendarPage f={f} threads={threads} />{adding && <NewTask f={f} onClose={() => setAdding(false)} />}</> : <TodayPage f={f} threads={threads} still={still} adding={adding} onAdded={() => setAdding(false)} toWork={() => go("work")} toCalendar={() => go("calendar")} />}</>}</main></div>
  </div>;
}
