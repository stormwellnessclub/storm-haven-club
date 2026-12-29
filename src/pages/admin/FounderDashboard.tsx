import { useState } from "react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { NoIndex } from "@/components/seo/NoIndex";
import { useFounderStatus } from "@/hooks/useFounder";
import { FounderShell } from "@/components/founder/FounderShell";
import "@/components/founder/founder.css";

/** Access is decided by founder_status in the database, not by staff role, so the assistant needs no admin role to open it. */
export default function FounderDashboard() {
  const [params] = useSearchParams(), { user, loading, authReady } = useAuth(), location = useLocation(), qc = useQueryClient(), status = useFounderStatus(), [problem, setProblem] = useState(""), [saving, setSaving] = useState(false);
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["founder", "status"] }); };
  if (authReady && !loading && !user) return <Navigate to="/auth" state={{ from: location }} replace />;
  const claim = async () => { setSaving(true); setProblem(""); const { error } = await (supabase as any).rpc("founder_claim_owner"); if (error) setProblem(error.message); await qc.invalidateQueries({ queryKey: ["founder", "status"] }); setSaving(false); };
  // The assistant has an office of their own; only a page it does not have yet still opens here.
  if (status.data?.side === "assistant" && ["", "calendar"].includes(params.get("page") ?? "")) return <Navigate to={`/executive-assistant${params.get("page") ? "?page=calendar" : ""}`} replace />;
  if (status.data?.side) return <><NoIndex /><FounderShell key={status.data.side} side={status.data.side} assistantSet={status.data.assistant_set} refreshStatus={refresh} /></>;
  return <div className="fd fd-gate"><NoIndex /><main>
    {loading || !authReady || status.isLoading ? <p role="status">Opening your dashboard.</p>
      : status.isError ? <><h1>That didn’t open</h1><p role="alert">{(status.error as Error).message}</p><button className="fd-go" onClick={() => status.refetch()}>Try again</button></>
      : status.data?.can_claim ? <><h1>Make this your dashboard</h1><p>The login you are using now becomes the owner’s side. Your list, your brand and payroll will open only for this login. You can invite your assistant next.</p>{problem && <p role="alert">{problem}</p>}<button className="fd-go" disabled={saving} onClick={() => void claim()}>{saving ? "Setting it up" : "This is me, set it up"}</button></>
      : <><h1>This page is private</h1><p>It opens only for the owner and the assistant they choose.</p><Link className="fd-button" to="/admin">Back to admin</Link></>}
  </main></div>;
}
