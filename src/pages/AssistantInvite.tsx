import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { NoIndex } from "@/components/seo/NoIndex";
import { StormLogo } from "@/components/founder/StormLogo";
import { Silk } from "@/components/assistant/Silk";
import "@/components/assistant/assistant.css";

type Invite = { name: string; email: string; has_account: boolean };
const ask = async (body: Record<string, unknown>) => {
  const { data, error } = await supabase.functions.invoke("founder-invite", { body });
  if (error) throw new Error("That didn’t go through. Check your connection and try again.");
  if (data?.error) throw new Error(data.error);
  return data;
};

/** Opened from the emailed link. The secret sits after the #, so it never reaches a server log. */
export default function AssistantInvite() {
  const nav = useNavigate(), qc = useQueryClient(), { user, signOut } = useAuth();
  const [token, setToken] = useState(""), [invite, setInvite] = useState<Invite | null>(null), [problem, setProblem] = useState(""), [closed, setClosed] = useState("");
  const [password, setPassword] = useState(""), [again, setAgain] = useState(""), [show, setShow] = useState(false), [busy, setBusy] = useState(false);
  useEffect(() => {
    const t = window.location.hash.slice(1); setToken(t);
    ask({ action: "open", token: t }).then(setInvite).catch((e) => setClosed(e.message));
  }, []);
  const known = !!invite?.has_account, signedIn = !!user && user.email?.toLowerCase() === invite?.email;

  const join = async (e: React.FormEvent) => {
    e.preventDefault(); if (!invite) return;
    if (!known && password !== again) return setProblem("The two passwords don’t match.");
    setBusy(true); setProblem("");
    try {
      if (known) {
        if (!signedIn) { const { error } = await supabase.auth.signInWithPassword({ email: invite.email, password }); if (error) throw new Error("That password didn’t match this email."); }
        await ask({ action: "accept", token });
      } else {
        await ask({ action: "accept", token, password });
        const { error } = await supabase.auth.signInWithPassword({ email: invite.email, password });
        if (error) return nav("/auth", { replace: true });
      }
      await qc.invalidateQueries({ queryKey: ["founder"] });
      nav("/executive-assistant", { replace: true });
    } catch (x) { setProblem((x as Error).message); } finally { setBusy(false); }
  };

  return <div className="ea ea-skin ea-join"><NoIndex /><main className="ea-hero"><Silk still={false} /><StormLogo />
    {closed ? <><h1>This link is closed</h1><p role="alert">{closed}</p><Link className="ea-button" to="/auth">Sign in</Link></>
      : !invite ? <p role="status">Opening your invitation.</p>
      : <><small className="ea-cap">Executive Office</small><h1>Welcome, <i>{invite.name.split(" ")[0]}.</i></h1>
        <p>Storm has invited you in as Executive Assistant. {known ? signedIn ? "You are signed in and ready." : "You already have an account with this email, so sign in with the password you use now." : "Choose a password only you know. Storm never sees it."}</p>
        {user && !signedIn ? <><p role="alert">Someone else is signed in on this device. Sign out to continue as {invite.email}.</p><button className="ea-cta" onClick={() => void signOut()}>Sign out</button></>
          : <form onSubmit={(e) => void join(e)}>
            <label className="ea-field">Email<input type="email" value={invite.email} readOnly autoComplete="username" /></label>
            {!signedIn && <label className="ea-field">Password<input type={show ? "text" : "password"} required minLength={known ? undefined : 10} maxLength={72} autoComplete={known ? "current-password" : "new-password"} aria-describedby="ea-rule" value={password} onChange={(e) => setPassword(e.target.value)} /></label>}
            {!known && <><p id="ea-rule" className="ea-dim">At least 10 characters.</p><label className="ea-field">Password again<input type={show ? "text" : "password"} required maxLength={72} autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} /></label></>}
            {!signedIn && <label className="ea-show"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />Show password</label>}
            {problem && <p role="alert">{problem}</p>}
            <div className="ea-actions"><button className="ea-cta" disabled={busy}>{busy ? "Opening your office" : "Open my office"} →</button>{known && !signedIn && <Link className="ea-link" to="/reset-password">I forgot my password</Link>}</div>
          </form>}</>}
  </main></div>;
}
