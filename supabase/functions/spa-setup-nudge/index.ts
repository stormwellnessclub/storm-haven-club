// Staff "Resend" for a spa appointment that is still missing set-up steps: one text + one email
// naming only what is still needed. Automatic sends live in send-spa-reminders.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { z } from "https://esm.sh/zod@3.23.8";
import { requireTrustedCaller } from "../_shared/requireTrustedCaller.ts";
import { sendSetupNudge } from "../_shared/spaSetup.ts";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-internal-task-token, x-internal-token, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Content-Type": "application/json",
};
const Body = z.object({ appointment_id: z.string().uuid() });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  const auth = await requireTrustedCaller(req, ["super_admin", "admin", "manager", "front_desk", "spa_staff"]);
  if (!auth.ok) return auth.response;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", { auth: { persistSession: false } });
    const result = await sendSetupNudge(admin, parsed.data.appointment_id, { kind: "manual", by: auth.userId });
    return json(result);
  } catch (e) {
    console.error("spa-setup-nudge error:", e);
    return json({ ok: false, reason: "error" }, 500);
  }
});
