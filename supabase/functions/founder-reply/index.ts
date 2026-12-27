// Sends one reply the owner approved on the Founder dashboard. The page sends only the record's id and the words;
// who receives it is always read from the record here, and each request is answered once.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { checkWords, firstName, isKind, REPLY, stillWaiting } from "./rules.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
// Problems come back as a normal answer so the page can show the exact words.
const json = (b: unknown) => new Response(JSON.stringify(b), { headers: { ...cors, "Content-Type": "application/json" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const url = Deno.env.get("SUPABASE_URL")!, service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  try {
    const me = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } }, auth: { persistSession: false } });
    const { data: side } = await me.rpc("founder_side");
    if (side !== "owner") return json({ error: "Only the owner’s login can send this." });

    const { kind, id, words } = await req.json().catch(() => ({}));
    if (!isKind(kind) || typeof id !== "string" || !UUID.test(id)) return json({ error: "That request couldn’t be read." });
    const checked = checkWords(words);
    if ("problem" in checked) return json({ error: checked.problem });

    const db = createClient(url, service, { auth: { persistSession: false } }), about = REPLY[kind], key = `${kind}:${id}`;
    const { data: row, error } = await db.from(about.table).select(about.columns).eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    const person = row as unknown as Record<string, unknown> | null;
    if (!stillWaiting(kind, person)) return json({ error: "Someone already took care of this one.", handled: true });

    // Claim it before sending, so two taps or two open pages can't both send.
    const claim = await db.from("founder_work_done").insert({ key, kind, decision: "sending", words: checked.words });
    if (claim.error) return json(claim.error.code === "23505" ? { error: "This one was already answered.", handled: true } : { error: "That didn’t save, so nothing was sent." });
    const mark = (decision: string) => db.from("founder_work_done").update({ decision, decided_at: new Date().toISOString() }).eq("key", key);

    const email = String(person!.email).trim();
    let r: Response;
    try {
      r = await fetch(`${url}/functions/v1/send-email`, {
        method: "POST", signal: AbortSignal.timeout(30_000),
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${service}` },
        body: JSON.stringify({ type: "staff_reply", to: email, data: { name: firstName(person!), subject: about.subject, message: checked.words, plainNote: true } }),
      });
    } catch (e) {
      // No answer came back, so it may have gone out. Never send it again by itself.
      console.error("founder-reply no answer", key, (e as Error).name);
      await mark("unsure");
      return json({ error: "The email service didn’t answer, so I can’t tell if it went out. Check before writing again.", handled: true });
    }
    if (r.status > 500) {
      console.error("founder-reply no answer", key, r.status);
      await mark("unsure");
      return json({ error: "The email service didn’t answer, so I can’t tell if it went out. Check before writing again.", handled: true });
    }
    if (!r.ok) {
      console.error("founder-reply refused", key, r.status);
      await db.from("founder_work_done").delete().eq("key", key);
      return json({ error: "The email service refused it. Nothing was sent." });
    }
    await mark("sent");
    if (kind === "training") {
      // The same person may have asked more than once; one answer covers them all.
      const { data: open } = await db.from("training_requests").select("id,email").eq("request_kind", "inquiry").eq("status", "new").limit(1000);
      const ids = (open ?? []).filter((x) => String(x.email).trim().toLowerCase() === email.toLowerCase()).map((x) => x.id);
      if (ids.length) await db.from("training_requests").update({ status: "contacted" }).in("id", ids);
    }
    return json({ ok: true });
  } catch (e) {
    console.error("founder-reply", (e as Error).message);
    return json({ error: "Something went wrong. Check whether it went out before trying again." });
  }
});
