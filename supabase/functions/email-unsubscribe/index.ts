// Signed email preference API. Legacy browser links redirect to the site after publication.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3";
import { verifyUnsubToken } from "../_shared/marketingEmail.ts";
import { recordEmailPreference } from "../_shared/emailUnsubscribe.ts";

const schema = z.object({ e: z.string().email().max(320), t: z.string().min(1).max(256), action: z.enum(["status", "unsubscribe", "resubscribe"]).default("unsubscribe") });
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (!["GET", "POST"].includes(req.method)) return json({ error: "Method not allowed" }, 405);
  const url = new URL(req.url);
  // Activated only once the website page is published.
  const legacyBrowserRedirect = false;
  if (req.method === "GET" && legacyBrowserRedirect) {
    const target = new URL("https://stormwellnessclub.com/unsubscribe");
    target.searchParams.set("e", url.searchParams.get("e") || "");
    target.searchParams.set("t", url.searchParams.get("t") || "");
    return new Response(null, { status: 302, headers: { ...corsHeaders, Location: target.toString(), "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
  }
  try {
    const isJson = req.headers.get("content-type")?.includes("application/json");
    const input = isJson ? await req.json() : { e: url.searchParams.get("e"), t: url.searchParams.get("t"), action: req.method === "GET" ? "status" : url.searchParams.get("a") === "resub" ? "resubscribe" : "unsubscribe" };
    const parsed = schema.safeParse(input);
    if (!parsed.success) return json({ valid: false, error: "This link isn't valid" }, 400);
    const { t, action } = parsed.data;
    const e = parsed.data.e.trim().toLowerCase();
    if (!(await verifyUnsubToken(e, t))) return json({ valid: false, error: "This link isn't valid" }, 400);
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    if (action === "status") {
      const { data, error } = await db.from("marketing_contacts").select("opted_in_email,unsubscribed_at").ilike("email", e.replace(/[%_\\]/g, "\\$&"));
      if (error) throw error;
      return json({ valid: true, unsubscribed: (data || []).some(r => r.opted_in_email === false || r.unsubscribed_at !== null) });
    }
    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
    await recordEmailPreference(db, e, action === "resubscribe");
    return json({ valid: true, unsubscribed: action === "unsubscribe" });
  } catch {
    return json({ error: "Could not save your email preference. Please retry." }, 503);
  }
});
