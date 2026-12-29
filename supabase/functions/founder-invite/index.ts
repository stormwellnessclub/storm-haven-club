// The assistant's invitation: the owner sends it, the invited person opens it and sets their own password.
// Who may do what is decided in the database (0314). Problems return as a normal answer so the page can show the exact words.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { checkPassword, checkPerson, fingerprint, newToken, passwordProblem, TOKEN } from "./rules.ts";

const json = (b: unknown) => new Response(JSON.stringify(b), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
const CLOSED = "This invitation is no longer open. Ask Storm to send a new one.";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const url = Deno.env.get("SUPABASE_URL")!, service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const db = createClient(url, service, { auth: { persistSession: false } });
  const authorization = req.headers.get("Authorization") ?? "";
  try {
    const body = await req.json().catch(() => ({}));

    if (body.action === "send") {
      const person = checkPerson(body.name, body.email);
      if ("problem" in person) return json({ error: person.problem });
      const me = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false } });
      const token = newToken();
      // Runs as the person asking, so the database itself refuses anyone but the owner.
      const { data: id, error } = await me.rpc("founder_invite_create", { p_name: person.name, p_email: person.email, p_hash: await fingerprint(token) });
      if (error) return json({ error: error.message });
      let sent = false;
      try {
        const r = await fetch(`${url}/functions/v1/send-email`, {
          method: "POST", signal: AbortSignal.timeout(30_000), headers: { "Content-Type": "application/json", Authorization: `Bearer ${service}` },
          body: JSON.stringify({ type: "executive_invitation", to: person.email, data: { firstName: person.name.split(" ")[0], inviteToken: token } }),
        });
        sent = r.ok;
        if (!r.ok) console.error("founder-invite email refused", r.status);
        else await r.body?.cancel();
      } catch (e) { console.error("founder-invite email no answer", (e as Error).name); }
      await db.from("founder_invites").update({ delivery: sent ? "sent" : "failed" }).eq("id", id);
      return json(sent ? { ok: true } : { error: "The invitation was made, but the email didn’t go out. Send it again." });
    }

    if (typeof body.token !== "string" || !TOKEN.test(body.token)) return json({ error: CLOSED });
    const hash = await fingerprint(body.token);
    const { data: invite, error: openError } = await db.rpc("founder_invite_open", { p_hash: hash });
    if (openError) throw new Error(openError.message);
    if (!invite) return json({ error: CLOSED, closed: true });
    if (body.action === "open") return json({ name: invite.name, email: invite.email, has_account: invite.has_account });

    if (body.action === "accept") {
      // Someone who already has an account proves it by signing in. An invitation never changes an existing password.
      if (invite.has_account) {
        const { data } = await db.auth.getUser(authorization.replace(/^Bearer /, ""));
        if (!data?.user) return json({ error: "Sign in with this email first.", sign_in: true });
        const { error } = await db.rpc("founder_invite_accept", { p_hash: hash, p_user: data.user.id });
        return json(error ? { error: error.message } : { ok: true });
      }
      const problem = checkPassword(body.password);
      if (problem) return json({ error: problem });
      const [first, ...rest] = String(invite.name).split(" ");
      const { data: made, error } = await db.auth.admin.createUser({ email: invite.email, password: body.password, email_confirm: true, user_metadata: { first_name: first, last_name: rest.join(" ") } });
      if (error || !made?.user) return json({ error: passwordProblem(error?.message ?? "") });
      const joined = await db.rpc("founder_invite_accept", { p_hash: hash, p_user: made.user.id });
      if (joined.error) { await db.auth.admin.deleteUser(made.user.id); return json({ error: joined.error.message }); }
      return json({ ok: true, email: invite.email });
    }
    return json({ error: "That request couldn’t be read." });
  } catch (e) {
    console.error("founder-invite failed", (e as Error).message);
    return json({ error: "That didn’t go through. Try again in a minute." });
  }
});
