// Public: store a membership interest form while applications are closed and tell the owner.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.25.76";
import { notifyOwner } from "npm:@lovable.dev/email-js@0.12.0";

const optional = (max: number) =>
  z.string().trim().max(max).optional().nullable().transform((v) => (v ? v : null));

const Body = z.object({
  first_name: z.string().trim().min(1).max(80),
  last_name: z.string().trim().min(1).max(80),
  email: z.string().trim().toLowerCase().email().max(255),
  phone: z.string().trim().min(7).max(30).regex(/^[0-9+()\-.\s]+$/),
  membership_tier: optional(80),
  referred_by_member: optional(100),
  note: optional(1000),
  referral_code: optional(60),
  trap: z.string().max(200).optional().nullable(),
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let parsed;
  try {
    parsed = Body.safeParse(await req.json());
  } catch {
    return json({ error: "Invalid request" }, 400);
  }
  if (!parsed.success) return json({ error: "Please check the form.", fields: parsed.error.flatten().fieldErrors }, 400);
  const { trap, ...entry } = parsed.data;

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  // One entry per email. The form is public and an email proves nothing, so a repeat
  // submission never replaces the saved request: it is kept beside it for staff to read.
  const { data: existing, error: findError } = await supabase
    .from("membership_interest")
    .select("id, first_name, last_name, phone, membership_tier, referred_by_member, note, later_submissions")
    .ilike("email", entry.email.replace(/[\\%_]/g, "\\$&")).maybeSingle();
  if (findError) {
    console.error("membership-interest lookup failed", findError.message);
    return json({ error: "We couldn't save your form. Please try again." }, 500);
  }

  if (existing) {
    const fields = ["first_name", "last_name", "phone", "membership_tier", "referred_by_member", "note"] as const;
    const later = Array.isArray(existing.later_submissions) ? existing.later_submissions : [];
    const last = later[later.length - 1] ?? existing;
    const changed = fields.some((f) => (entry[f] ?? null) !== ((last as Record<string, unknown>)[f] ?? null));
    if (changed && !trap) {
      const next = [...later, { submitted_at: new Date().toISOString(), ...Object.fromEntries(fields.map((f) => [f, entry[f] ?? null])) }].slice(-5);
      const { error } = await supabase.from("membership_interest").update({ later_submissions: next }).eq("id", existing.id);
      if (error) {
        console.error("membership-interest update failed", error.message);
        return json({ error: "We couldn't save your form. Please try again." }, 500);
      }
    }
    return json({ ok: true });
  }

  const id = crypto.randomUUID();
  const { error } = await supabase.from("membership_interest").insert({ id, ...entry });
  if (error) {
    // Two taps at once: the first one saved it.
    if (error.code === "23505") return json({ ok: true });
    console.error("membership-interest insert failed", error.message);
    return json({ error: "We couldn't save your form. Please try again." }, 500);
  }
  if (trap) return json({ ok: true }); // a bot: stored, not emailed

  const result = await notifyOwner(
    {
      subject: "New membership invitation request",
      text: [
        `Name: ${entry.first_name} ${entry.last_name}`,
        `Email: ${entry.email}`,
        `Phone: ${entry.phone}`,
        `Tier of interest: ${entry.membership_tier ?? "Not given"}`,
        `Referred by: ${entry.referred_by_member ?? "Not given"}`,
        `Note: ${entry.note ?? "None"}`,
        "",
        "See the full list under Membership Invitation Requests in the admin menu.",
      ].join("\n"),
      replyTo: entry.email,
    },
    { apiKey: Deno.env.get("LOVABLE_API_KEY"), idempotencyKey: `membership-interest-${id}` },
  );
  console.log("owner notification", JSON.stringify(result));
  return json({ ok: true });
});
