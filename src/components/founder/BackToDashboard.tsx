import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { forgetPlace, readPlace } from "@/lib/founderReturn";

/** Shown on staff pages only when the owner got there from the dashboard in this tab. */
export function BackToDashboard() {
  const { pathname } = useLocation(), nav = useNavigate(), [url, setUrl] = useState<string | null>(null);
  const here = /^\/(admin|events-portal|frontdesk)(\/|$)/.test(pathname) && !pathname.startsWith("/admin/founder");
  // Read after paint: the dashboard writes its place as it closes.
  useEffect(() => { const t = setTimeout(() => setUrl(here ? readPlace()?.url ?? null : null), 0); return () => clearTimeout(t); }, [here, pathname]);
  if (!here || !url) return null;
  return <div className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center overflow-hidden rounded-full border bg-background text-sm text-foreground shadow-lg print:hidden">
    <button type="button" className="min-h-11 whitespace-nowrap px-4 font-medium hover:bg-muted" onClick={() => nav(url)}>Back to your dashboard</button>
    <button type="button" aria-label="Hide this" className="min-h-11 border-l px-4 hover:bg-muted" onClick={() => { forgetPlace(); setUrl(null); }}>×</button></div>;
}
