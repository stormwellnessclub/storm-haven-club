// Emails a one-time code to the address on an unlinked membership, so the
// membership is attached only to someone who can read that inbox.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

function sixDigitCode(): string {
  // Rejection sampling keeps every code equally likely.
  const buf = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / 1_000_000) * 1_000_000;
  do crypto.getRandomValues(buf); while (buf[0] >= limit);
  return String(buf[0] % 1_000_000).padStart(6, "0");
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const auth = req.headers.get("Authorization");
  if (!auth?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);

  const admin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } },
  );
  const { data: userData, error: userErr } = await admin.auth.getUser(auth.slice(7));
  if (userErr || !userData?.user) return json({ error: "Unauthorized" }, 401);

  const resendKey = Deno.env.get("RESEND_API_KEY");
  if (!resendKey) return json({ error: "Email service not configured" }, 500);

  const code = sixDigitCode();
  const { data, error } = await admin.rpc("member_link_issue_code", {
    _user_id: userData.user.id,
    _code: code,
  });
  if (error) {
    console.error("[member-link-verify] issue failed:", error.message);
    return json({ error: "Could not create a code" }, 500);
  }

  const status = (data as { status?: string })?.status ?? "none";
  if (status !== "sent") return json({ status });

  const { email, first_name } = data as { email: string; first_name?: string };
  const greeting = first_name ? `Hi ${escapeHtml(first_name)},` : "Hello,";
  const html = `<div style="font-family:Georgia,serif;max-width:480px;margin:0 auto;padding:32px 24px;color:#2b2420">
    <p style="font-size:16px;line-height:1.6">${greeting}</p>
    <p style="font-size:16px;line-height:1.6">Enter this code to connect your Storm Wellness Club membership to your online account:</p>
    <p style="font-size:34px;letter-spacing:8px;font-weight:bold;text-align:center;margin:28px 0">${code}</p>
    <p style="font-size:14px;line-height:1.6;color:#6b5f57">The code works for 15 minutes. If you did not ask for it, you can ignore this email and nothing will change.</p>
    <p style="font-size:14px;line-height:1.6;color:#6b5f57">The Storm Wellness Club Team</p>
  </div>`;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: "Storm Wellness Club <admin@stormwellnessclub.com>",
      to: [email],
      subject: "Your Storm Wellness Club confirmation code",
      html,
    }),
  });
  if (!res.ok) {
    console.error("[member-link-verify] email failed:", res.status, await res.text());
    return json({ error: "Could not send the email" }, 502);
  }
  return json({ status: "sent" });
});
