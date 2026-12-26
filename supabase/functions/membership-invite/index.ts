// Staff: email a private invitation to apply and check its delivery.
// Scheduled timer: send the one follow-up reminder when the owner has switched it on.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.25.76";
import { requireStaff } from "../_shared/requireStaff.ts";
import { isValidInternalToken, presentedInternalToken } from "../_shared/internalTaskToken.ts";
import { deliveryLabel, reminderDueAt, reminderSkip, sendBlock, shouldArmReminder } from "./rules.ts";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("send"), id: z.string().uuid() }),
  z.object({ action: z.literal("refresh"), ids: z.array(z.string().uuid()).min(1).max(50) }),
  z.object({ action: z.literal("remind"), id: z.string().uuid() }),
]);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const url = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

/** Sends through the club's branded sender; returns the provider's email id. */
async function sendInvitation(to: string, firstName: string, inviteToken: string, reminder: boolean): Promise<string | null> {
  const res = await fetch(`${url}/functions/v1/send-email`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${serviceKey}` },
    body: JSON.stringify({ type: "membership_invitation", to, data: { firstName, name: firstName, inviteToken, reminder } }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Email failed [${res.status}]: ${text.slice(0, 300)}`);
  const parsed = JSON.parse(text);
  return parsed?.data?.data?.id ?? parsed?.data?.id ?? null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let parsed;
  try { parsed = Body.safeParse(await req.json()); } catch { return json({ error: "Invalid request" }, 400); }
  if (!parsed.success) return json({ error: "Invalid request", fields: parsed.error.flatten().fieldErrors }, 400);
  const body = parsed.data;

  const internal = await isValidInternalToken(presentedInternalToken(req));
  let staffId: string | null = null;
  if (body.action === "remind") {
    if (!internal) return json({ error: "Unauthorized" }, 401);
  } else if (!internal) {
    const staff = await requireStaff(req);
    if (!staff.ok) return staff.response;
    staffId = staff.userId === "service_role" ? null : staff.userId;
  }

  const db = createClient(url, serviceKey, { auth: { persistSession: false } });

  try {
    if (body.action === "refresh") {
      const { data: rows, error } = await db.from("membership_interest")
        .select("id, invite_email_id, invite_email_status").in("id", body.ids).not("invite_email_id", "is", null);
      if (error) throw new Error(error.message);
      const key = Deno.env.get("RESEND_API_KEY");
      if (!key) return json({ error: "Email service not configured" }, 500);
      let updated = 0;
      for (const r of rows ?? []) {
        const res = await fetch(`https://api.resend.com/emails/${r.invite_email_id}`, { headers: { Authorization: `Bearer ${key}` } });
        if (!res.ok) { console.error(`delivery lookup failed [${res.status}]: ${(await res.text()).slice(0, 200)}`); continue; }
        const label = deliveryLabel((await res.json())?.last_event);
        if (label !== r.invite_email_status) {
          await db.from("membership_interest").update({ invite_email_status: label }).eq("id", r.id);
          updated++;
        }
      }
      return json({ ok: true, updated });
    }

    const { data: row, error } = await db.from("membership_interest").select("*").eq("id", body.id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) return json({ error: "This request no longer exists." }, 404);

    if (body.action === "remind") {
      const { data: settings } = await db.from("membership_application_settings").select("invite_reminder_enabled").maybeSingle();
      const skip = reminderSkip(row, settings?.invite_reminder_enabled === true);
      if (skip) {
        await db.from("membership_interest").update({ reminder_due_at: null }).eq("id", row.id);
        console.log("reminder skipped", row.id, skip);
        return json({ ok: true, skipped: skip });
      }
      // Claim first so a repeated timer run cannot send twice.
      const { data: claimed } = await db.from("membership_interest")
        .update({ reminder_sent_at: new Date().toISOString(), reminder_due_at: null })
        .eq("id", row.id).eq("status", "invited").eq("invite_token", row.invite_token).is("reminder_sent_at", null).select("id");
      if (!claimed?.length) return json({ ok: true, skipped: "already_reminded" });
      const emailId = await sendInvitation(row.email, row.first_name, row.invite_token, true);
      await db.from("membership_interest").update({ reminder_email_id: emailId }).eq("id", row.id);
      return json({ ok: true, sent: true });
    }

    // send / resend
    const now = new Date();
    const block = sendBlock(row, now);
    if (block) return json({ error: block }, 409);

    let token: string = row.invite_token;
    if (row.status !== "invited" || !token) {
      token = crypto.randomUUID();
      const { data: granted, error: grantError } = await db.from("membership_interest")
        .update({ status: "invited", invite_token: token, invited_at: now.toISOString(), invited_by: staffId, invite_opened_at: null, declined_at: null, declined_by: null })
        .eq("id", row.id).neq("status", "applied").select("id");
      if (grantError) throw new Error(grantError.message);
      if (!granted?.length) return json({ error: "This person has already applied." }, 409);
    }
    // Mark the send before it goes out so two taps at once cannot both send.
    const { data: marked } = await db.from("membership_interest")
      .update({ invite_sent_at: now.toISOString(), invite_sent_by: staffId, invite_send_count: (row.invite_send_count ?? 0) + 1, invite_email_status: "sending" })
      .eq("id", row.id).eq("invite_send_count", row.invite_send_count ?? 0).select("id");
    if (!marked?.length) return json({ error: "An invitation was just sent to this person." }, 409);

    let emailId: string | null;
    try {
      emailId = await sendInvitation(row.email, row.first_name, token, false);
    } catch (e) {
      await db.from("membership_interest").update({ invite_email_status: "failed" }).eq("id", row.id);
      throw e;
    }
    const update: Record<string, unknown> = { invite_email_id: emailId, invite_email_status: "sent" };
    if (shouldArmReminder(row)) {
      const due = reminderDueAt(now);
      const { error: armError } = await db.rpc("arm_membership_invite_reminder", { _id: row.id, _at: due.toISOString() });
      if (armError) console.error("reminder timer failed", armError.message);
      else update.reminder_due_at = due.toISOString();
    }
    await db.from("membership_interest").update(update).eq("id", row.id);
    return json({ ok: true, token });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Unknown error";
    console.error("membership-invite failed:", message);
    return json({ error: "The invitation could not be sent.", details: message }, 500);
  }
});
