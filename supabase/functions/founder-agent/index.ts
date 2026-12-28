import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { type AgentKey, allowed, cleanResult, conversation, instructionsFor, problemFor, schemaFor } from "./rules.ts";
import { isMarketing, repairAsk } from "./marketing.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
// Problems come back as a normal answer so the page can show the exact words.
const json = (b: unknown) => new Response(JSON.stringify(b), { headers: { ...cors, "Content-Type": "application/json" } });

async function think(key: string, agent: AgentKey, instructions: string, input: unknown, wait = 110_000) {
  const r = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
    method: "POST", signal: AbortSignal.timeout(wait),
    headers: { "Lovable-API-Key": key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", "X-Lovable-AIG-SDK": "fetch" },
    body: JSON.stringify({
      model: "openai/gpt-6-astra", stream: true, store: false, reasoning: { effort: "low" }, max_output_tokens: isMarketing(agent) ? 10_000 : 6000,
      instructions, input, text: { format: { type: "json_schema", name: "agent_answer", strict: true, schema: schemaFor(agent) } },
    }),
  });
  if (!r.ok || !r.body) { console.error("founder-agent gateway", r.status); throw new Error(problemFor(r.status)); }
  let out = "", buf = "";
  const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += value;
    const lines = buf.split("\n"); buf = lines.pop() || "";
    for (const l of lines) {
      if (!l.startsWith("data:")) continue;
      try { const ev = JSON.parse(l.slice(5)); if (ev.type === "response.output_text.delta") out += ev.delta; } catch { /* not a data line */ }
    }
  }
  try { return JSON.parse(out); } catch { throw new Error(problemFor(500)); }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const url = Deno.env.get("SUPABASE_URL")!, key = Deno.env.get("LOVABLE_API_KEY");
  // Everything the person may see or start is decided by the database, under their own login.
  const me = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } }, auth: { persistSession: false } });
  let id: string | null = null;
  const finish = (o: Record<string, unknown>) => createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } })
    .from("founder_agent_runs").update({ ...o, finished_at: new Date().toISOString() }).eq("id", id!);
  try {
    if (!key) return json({ error: "The AI connection isn't switched on in Lovable." });
    const body = await req.json().catch(() => ({}));
    const agent = String(body.agent ?? ""), ask = String(body.ask ?? "").trim(), brief = String(body.brief ?? "");
    const { data: side } = await me.rpc("founder_side");
    if (!side || !allowed(side, agent)) return json({ error: "This login can't use that agent." });
    if (!ask || ask.length > 2000) return json({ error: "Keep the request between 1 and 2,000 characters." });
    const past = await me.from("founder_agent_runs").select("ask,result").eq("agent", agent).eq("status", "ready").is("removed_at", null).order("created_at", { ascending: false }).limit(3);
    const started = await me.rpc("founder_agent_start", { p_agent: agent, p_ask: ask });
    if (started.error) return json({ error: started.error.message });
    id = started.data as string;
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Detroit" });
    const who = agent as AgentKey, rules = instructionsFor(who, side), input = conversation([...(past.data ?? [])].reverse(), brief, ask), began = Date.now();
    const first = await think(key, who, rules, input);
    let result = cleanResult(first, today, who);
    // A piece that breaks the club's rules is sent back once. Whatever is still wrong is shown beside it, never hidden.
    if (result?.drafts.some((d) => d.flags?.length) && Date.now() - began < 70_000) {
      const wrong = (r: typeof result) => r!.drafts.reduce((n, d) => n + (d.flags?.length ?? 0), 0);
      try {
        const again = cleanResult(await think(key, who, rules, [...input, { role: "assistant", content: JSON.stringify(first) }, { role: "user", content: repairAsk(result.drafts) }], 60_000), today, who);
        if (again && again.drafts.length === result.drafts.length && wrong(again) < wrong(result)) result = again;
      } catch { /* the first answer stands, with its notes */ }
    }
    if (!result) throw new Error(problemFor(500));
    const { error } = await finish({ status: "ready", result });
    if (error) throw new Error("The answer couldn't be saved. Try again.");
    return json({ id });
  } catch (e) {
    const problem = (e as Error).name === "TimeoutError" ? "That took too long. Try a smaller request." : (e as Error).message;
    if (id) await finish({ status: "failed", problem: problem.slice(0, 300) });
    return json({ error: problem });
  }
});
