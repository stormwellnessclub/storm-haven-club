import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { type AgentKey, allowed, cleanResult, cleanSort, conversation, instructionsFor, type Looked, problemFor, schemaFor, SORT_SCHEMA, sortRules, sourcesFor, taught, wantsToLook } from "./rules.ts";
import { isMarketing, repairAsk } from "./marketing.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};
// Problems come back as a normal answer so the page can show the exact words.
const json = (b: unknown) => new Response(JSON.stringify(b), { headers: { ...cors, "Content-Type": "application/json" } });

async function think(key: string, agent: AgentKey, instructions: string, input: unknown, wait = 110_000, schema: unknown = schemaFor(agent)) {
  const r = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
    method: "POST", signal: AbortSignal.timeout(wait),
    headers: { "Lovable-API-Key": key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", "X-Lovable-AIG-SDK": "fetch" },
    body: JSON.stringify({
      model: "openai/gpt-6-astra", stream: true, store: false, reasoning: { effort: "low" }, max_output_tokens: isMarketing(agent) ? 10_000 : 6000,
      instructions, input, text: { format: { type: "json_schema", name: "agent_answer", strict: true, schema } },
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
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Detroit" });
    if (body.mode === "sort") {
      // Read under the owner's own login: nobody else can open a thought. The words are never copied into the job list.
      const { data: t } = await me.from("founder_thoughts").select("words").eq("id", String(body.thought ?? "")).maybeSingle();
      if (side !== "owner" || !t) return json({ error: "That thought couldn't be found." });
      const began = await me.rpc("founder_agent_start", { p_agent: "chief", p_ask: "Read a thought again" });
      if (began.error) return json({ error: began.error.message });
      id = began.data as string;
      const parts = cleanSort(await think(key, "chief", sortRules(today), [{ role: "user", content: `<<<THOUGHT\n${t.words.replace(/<<<|>>>/g, "")}\nEND>>>` }], 90_000, SORT_SCHEMA), t.words, today);
      await finish({ status: parts ? "ready" : "failed", removed_at: new Date().toISOString() });
      return json(parts ? { parts } : { error: "The new sorting left something out, so your first one was kept." });
    }
    if (!ask || ask.length > 2000) return json({ error: "Keep the request between 1 and 2,000 characters." });
    const past = await me.from("founder_agent_runs").select("ask,result").eq("agent", agent).eq("status", "ready").is("removed_at", null).order("created_at", { ascending: false }).limit(3);
    const started = await me.rpc("founder_agent_start", { p_agent: agent, p_ask: ask });
    if (started.error) return json({ error: started.error.message });
    id = started.data as string;
    const began = Date.now(), left = () => 140_000 - (Date.now() - began), who = agent as AgentKey, looked: Looked[] = [];
    // What the owner taught them. The assistant's login can't read it, so it never shapes the assistant's answers.
    const memory = await me.from("founder_memory").select("rule").eq("active", true).in("scope", ["everyone", agent]).order("created_at", { ascending: false }).limit(30);
    const rules = instructionsFor(who, side) + taught((memory.data ?? []).map((m: { rule: string }) => m.rule)), input: { role: string; content: string }[] = conversation([...(past.data ?? [])].reverse(), brief, ask);
    let may = sourcesFor(who, side), first = await think(key, who, rules, input, 110_000, schemaFor(who, may));
    // Up to two rounds of reading. Each record is opened with this person's own login, so the database decides what comes back.
    for (let round = 0; round < 2 && left() > 60_000; round++) {
      const want = wantsToLook(first, may);
      if (!want.length) break;
      const got = await Promise.all(want.map(async (source) => { const r = await me.rpc("founder_look", { p_agent: agent, p_source: source }); if (r.data) looked.push({ source, read_at: r.data.read_at }); return `${source}: ${r.error ? "could not be read" : JSON.stringify(r.data.rows).slice(0, 7000)}`; }));
      may = may.filter((x) => !want.includes(x));
      input.push({ role: "assistant", content: JSON.stringify({ look: want }) }, { role: "user", content: `<<<CLUB RECORDS\n${got.join("\n").replace(/<<<|>>>/g, "")}\nEND>>>\n\nNow answer the request. Say what the records don't show.` });
      if (round === 1) may = [];
      first = await think(key, who, rules, input, Math.min(110_000, left()), schemaFor(who, may));
    }
    let result = cleanResult(first, today, who);
    // A piece that breaks the club's rules is sent back once. Whatever is still wrong is shown beside it, never hidden.
    if (result?.drafts.some((d) => d.flags?.length) && left() > 65_000) {
      const wrong = (r: typeof result) => r!.drafts.reduce((n, d) => n + (d.flags?.length ?? 0), 0);
      try {
        const again = cleanResult(await think(key, who, rules, [...input, { role: "assistant", content: JSON.stringify(first) }, { role: "user", content: repairAsk(result.drafts) }], Math.min(60_000, left())), today, who);
        if (again && again.drafts.length === result.drafts.length && wrong(again) < wrong(result)) result = again;
      } catch { /* the first answer stands, with its notes */ }
    }
    if (!result) throw new Error(problemFor(500));
    const { error } = await finish({ status: "ready", result: looked.length ? { ...result, looked } : result });
    if (error) throw new Error("The answer couldn't be saved. Try again.");
    return json({ id });
  } catch (e) {
    const problem = (e as Error).name === "TimeoutError" ? "That took too long. Try a smaller request." : (e as Error).message;
    if (id) await finish({ status: "failed", problem: problem.slice(0, 300) });
    return json({ error: problem });
  }
});
