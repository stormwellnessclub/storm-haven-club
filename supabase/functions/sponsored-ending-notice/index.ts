// Daily: one email to each sponsored member 30 days before their sponsored membership ends.
// Who is due, the send-once claim and the private apply link live in claim_sponsored_ending_notices().
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { requireTrustedCaller } from "../_shared/requireTrustedCaller.ts";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  // The daily schedule signs its call; an admin or internal caller may also ask (for a dry run).
  if (authenticateCronRequest(req) !== null) {
    const auth = await requireTrustedCaller(req, ["super_admin", "admin"]);
    if (!auth.ok) return auth.response;
  }
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // { "dry_run": true } lists who would be emailed and sends nothing.
  let dryRun = false;
  try { dryRun = (await req.json())?.dry_run === true; } catch { /* no body */ }

  const { data: due, error } = await db.rpc("claim_sponsored_ending_notices", { p_dry_run: dryRun });
  if (error) { console.error("sponsored notices lookup failed", error.message); return json({ error: error.message }, 500); }
  if (dryRun) return json({ dry_run: true, would_email: (due ?? []).map((d: any) => ({ member_id: d.member_id, end_date: d.end_date })) });

  let sent = 0, failed = 0;
  for (const d of due ?? []) {
    const { error: sendError } = await db.functions.invoke("send-email", {
      body: { type: "sponsored_membership_ending", to: d.email, data: { first_name: d.first_name, end_date: d.end_date, invite_token: d.invite_token } },
    });
    // Left unsent, the claim is retried on tomorrow's run.
    if (sendError) { failed++; console.error("sponsored notice failed", d.member_id, sendError.message); continue; }
    const { error: markError } = await db.from("sponsored_ending_notices").update({ sent_at: new Date().toISOString() })
      .eq("member_id", d.member_id).eq("end_date", d.end_date);
    if (markError) console.error("sponsored notice sent but not marked", d.member_id, markError.message);
    sent++;
  }
  return json({ sent, failed }, failed ? 500 : 200);
});
