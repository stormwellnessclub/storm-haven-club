import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { clock, dayWord, detroitParts } from "@/lib/founder";
import type { Level, Module } from "@/hooks/useFounderStatus";
import { PageHead, Section, Sheet } from "./bits";

type TeamRecord = {
  assistant: { name: string | null; email: string | null; status: "active" | "suspended"; joined_at: string | null; last_login: string | null; last_seen: string | null; staff_roles: string[] } | null;
  invite: { id: string; name: string; email: string; created_at: string; expires_at: string; expired: boolean; delivery: "sending" | "sent" | "failed"; opened_at: string | null } | null;
  permissions: Record<Module, Level>;
  history: { at: string; what: string }[];
};
const NAMES: { key: Module; name: string; about: string; levels: Level[] }[] = [
  { key: "tasks", name: "Their own work", about: "The tasks you give them.", levels: ["none", "view", "work"] },
  { key: "shared", name: "Your shared responsibilities", about: "Only the ones you put on the shared list.", levels: ["none", "view", "work"] },
  { key: "messages", name: "Messages and files", about: "Conversations on shared work, notes and the daily recap.", levels: ["none", "view", "work"] },
  { key: "events", name: "Club events", about: "Events, dates and preparation lists. Never guest names or money.", levels: ["none", "view", "work"] },
  { key: "calendar", name: "Calendar", about: "Classes, events, and only what you open from your own. Can work lets them ask for a time.", levels: ["none", "view", "work"] },
  { key: "marketing", name: "Club marketing", about: "Campaign drafts. You still approve everything.", levels: ["none", "view", "work"] },
  { key: "agents", name: "AI agents", about: "They answer only from what is open above.", levels: ["none", "work"] },
];
const LEVEL: Record<Level, string> = { none: "Hidden", view: "Can see", work: "Can work" };
const NEVER = ["Revenue and profit", "Payroll and pay", "Expenses and budgets", "Bank accounts and Stripe", "Financial reports", "Confidential HR", "Your thoughts and private notes", "Your personal brand", "These settings"];
const db = supabase as any;
const said = (what: string) => { const [, m, l] = what.match(/^(\w+) set to (\w+)$/) ?? [], n = NAMES.find((x) => x.key === m); return n ? `${n.name}: ${LEVEL[l as Level]?.toLowerCase()}` : what.replace(/^./, (c) => c.toUpperCase()); };

/** Settings, Team Access & Permissions. Every button here calls a database function that answers only to the owner. */
export function TeamAccess({ refresh }: { refresh: () => void }) {
  const q = useQuery({ queryKey: ["founder", "team"], refetchOnWindowFocus: true, queryFn: async () => { const { data, error } = await db.rpc("founder_team"); if (error) throw new Error(error.message); return data as TeamRecord; } });
  const [name, setName] = useState(""), [email, setEmail] = useState(""), [busy, setBusy] = useState(""), [problem, setProblem] = useState(""), [removing, setRemoving] = useState(false);
  const today = detroitParts(new Date().toISOString()).date, when = (iso: string | null) => { if (!iso) return "Not yet"; const p = detroitParts(iso); return `${dayWord(p.date, today)} at ${clock(p.minutes)}`.replace(/^./, (c) => c.toUpperCase()); };
  const go = async (key: string, run: () => PromiseLike<{ data?: any; error: { message: string } | null }>, said: string) => {
    setBusy(key); setProblem("");
    const { data, error } = await run(), bad = error?.message ?? data?.error; if (bad) setProblem(bad); else toast(said);
    await q.refetch(); refresh(); setBusy(""); return !bad;
  };
  const send = (n: string, e: string) => go("send", () => supabase.functions.invoke("founder-invite", { body: { action: "send", name: n, email: e } }), `The invitation is on its way to ${e}`);
  const status = (s: string, said: string) => go(s, () => db.rpc("founder_set_assistant_status", { p_status: s }), said);
  if (q.isLoading) return <div className="fd-page"><p role="status">Opening your settings.</p></div>;
  if (q.error || !q.data) return <div className="fd-page"><PageHead title="Team Access & Permissions" /><p role="alert">{(q.error as Error)?.message} <button className="fd-text" onClick={() => void q.refetch()}>Try again</button></p></div>;
  const { assistant: a, invite: i, permissions, history } = q.data;

  return <div className="fd-page"><PageHead title="Team Access & Permissions" action={<a className="fd-button" href="/executive-assistant?view=1" target="_blank" rel="noreferrer">View as Assistant</a>}>Who can open an office connected to yours, and exactly what they can do in it.</PageHead>
    {problem && <p role="alert" className="fd-warn">{problem}</p>}
    {a ? <Section title="Executive Assistant" action={<span className="fd-pill">{a.status === "active" ? "Active" : "Suspended"}</span>}>
      <div><strong>{a.name ?? "No name on file"}</strong><p>{a.email}</p></div>
      {a.staff_roles.length > 0 && <p role="alert" className="fd-warn">This login also has a staff role ({a.staff_roles.join(", ").replace(/_/g, " ")}). Staff logins can open club money in other parts of the site. Remove the staff role, or remove this access and invite a different email.</p>}
      <dl className="fd-facts"><div><dt>Joined</dt><dd>{when(a.joined_at)}</dd></div><div><dt>Last sign in</dt><dd>{when(a.last_login)}</dd></div><div><dt>Last opened the office</dt><dd>{when(a.last_seen)}</dd></div></dl>
      <div className="fd-row">{a.status === "active" ? <button disabled={!!busy} onClick={() => void status("suspended", "Their access is paused")}>Suspend access</button> : <button className="fd-go" disabled={!!busy} onClick={() => void status("active", "Their access is back on")}>Give access back</button>}<button disabled={!!busy} onClick={() => setRemoving(true)}>Remove access</button></div></Section>
    : i ? <Section title="Invitation" action={<span className="fd-pill">{i.expired ? "Expired" : i.delivery === "failed" ? "Email didn’t send" : i.opened_at ? "Opened" : i.delivery === "sent" ? "Sent" : "Sending"}</span>}>
      <div><strong>{i.name}</strong><p>{i.email}</p></div>
      <dl className="fd-facts"><div><dt>Sent</dt><dd>{when(i.created_at)}</dd></div><div><dt>Opened</dt><dd>{when(i.opened_at)}</dd></div><div><dt>{i.expired ? "Expired" : "Works until"}</dt><dd>{when(i.expires_at)}</dd></div></dl>
      <div className="fd-row"><button className="fd-go" disabled={!!busy} onClick={() => void send(i.name, i.email)}>{busy === "send" ? "Sending" : "Send again"}</button><button disabled={!!busy} onClick={() => void go("revoke", () => db.rpc("founder_invite_revoke"), "The invitation is cancelled")}>Cancel invitation</button></div>
      <p>Sending again closes the earlier link.</p></Section>
    : <Section title="Invite your Executive Assistant"><p>They get a private link that works once, for 7 days. They choose their own password.</p>
      <form className="fd-form" onSubmit={(e) => { e.preventDefault(); void send(name.trim(), email.trim()).then((ok) => { if (ok) { setName(""); setEmail(""); } }); }}>
        <label>Their name<input required maxLength={120} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} /></label><label>Their email<input required type="email" maxLength={255} autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <button className="fd-go" disabled={!!busy || !name.trim() || !email.trim()}>{busy === "send" ? "Sending" : "Send invitation"}</button></form></Section>}

    <Section title="What they can do"><p>Changes take effect right away.</p><ul className="fd-plain fd-access">{NAMES.map((m) => <li key={m.key} className="fd-between"><div><strong>{m.name}</strong><small>{m.about}</small></div>
      <div role="group" aria-label={m.name} className="fd-levels">{m.levels.map((l) => <button key={l} aria-pressed={permissions[m.key] === l} disabled={!!busy} onClick={() => permissions[m.key] !== l && void go(m.key, () => db.rpc("founder_set_permission", { p_module: m.key, p_level: l }), `${m.name}: ${LEVEL[l].toLowerCase()}`)}>{LEVEL[l]}</button>)}</div></li>)}</ul></Section>
    <Section title="Always private to you"><p>These have no switch. The database refuses them to the assistant, whatever the page shows.</p><ul className="fd-row fd-never">{NEVER.map((n) => <li key={n} className="fd-pill">{n}</li>)}</ul></Section>
    {history.length > 0 && <Section title="What changed"><ul className="fd-plain">{history.map((h, n) => <li key={n} className="fd-between"><span>{said(h.what)}</span><small>{when(h.at)}</small></li>)}</ul></Section>}
    {removing && a && <Sheet title="Remove their access?" about="Their office closes right away. Work they shared stays with you. To let them back in, you send a new invitation." onClose={() => setRemoving(false)}><div className="fd-row"><button className="fd-go" disabled={!!busy} onClick={() => void status("removed", "Their access is removed").then(() => setRemoving(false))}>Remove access</button><button onClick={() => setRemoving(false)}>Keep it</button></div></Sheet>}
  </div>;
}
