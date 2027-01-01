import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { requireStaff } from "../_shared/requireStaff.ts";
import { sendTeamLogin, TeamLoginError } from "../_shared/teamLogin.ts";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Content-Type": "application/json",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers });
  const gate = await requireStaff(req, ["super_admin", "admin", "manager"]);
  if (!gate.ok) return gate.response;
  // Errors return 200 so the screen can show the real message.
  const reply = (body: unknown) => new Response(JSON.stringify(body), { headers });
  try {
    const { kind, id } = await req.json().catch(() => ({}));
    if ((kind !== "instructor" && kind !== "therapist") || !/^[0-9a-f-]{36}$/i.test(String(id ?? ""))) {
      return reply({ success: false, error: "Choose a team member first." });
    }
    const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } });
    return reply({ success: true, ...(await sendTeamLogin(supabase, kind, id)) });
  } catch (e) {
    console.error("[send-team-login]", (e as Error).message);
    return reply({ success: false, error: e instanceof TeamLoginError ? e.message : "The login email could not be sent. Please try again." });
  }
});
