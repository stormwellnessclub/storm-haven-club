// Sends the guest personalization form link (email + text) for an event.
// Staff or the server only. Nothing goes out unless the owner has approved the
// message for that event (events.intake_outreach_approved).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { Resend } from "https://esm.sh/resend@2.0.0";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.23.8";
import { requireTrustedCaller } from "../_shared/requireTrustedCaller.ts";
import { GUEST_FORM_SUBJECT, guestFormEmailHtml, guestFormPlainText, guestFormText } from "../_shared/eventIntakeEmail.ts";
import { type FormRow, groupRecipients, REMINDER_GAP_MS } from "./recipients.ts";

const FROM = "Storm Wellness Club <hello@stormwellnessclub.com>";
const SITE = "https://stormwellnessclub.com";
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const Body = z.object({
  event_id: z.string().uuid(),
  // unsent: guests who never got the link. reminder: guests who got it and have not responded. one: a single guest.
  mode: z.enum(["unsent", "reminder", "one"]),
  form_id: z.string().uuid().optional(),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const trusted = await requireTrustedCaller(req);
  if (!trusted.ok) return trusted.response;
  try {
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: "Invalid request", fields: parsed.error.flatten().fieldErrors }, 400);
    const { event_id, mode, form_id } = parsed.data;
    if (mode === "one" && !form_id) return json({ error: "Choose a guest." }, 400);

    const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "", {
      auth: { persistSession: false },
    });
    const { data: event } = await admin.from("events")
      .select("id, intake_closes_at, intake_outreach_approved").eq("id", event_id).maybeSingle();
    if (!event?.intake_closes_at) return json({ error: "This event has no guest form." }, 400);
    if (!event.intake_outreach_approved) return json({ sent: 0, off: true, error: "Messages are off until the owner approves them." }, 409);
    if (Date.now() >= new Date(event.intake_closes_at).getTime()) return json({ sent: 0, error: "The preparation deadline has passed." }, 409);

    const { data: rows, error } = await admin.from("event_intake_forms")
      .select("id, access_token, submitted_at, link_sent_at, reminder_sent_at, outreach_log, created_at, event_tickets!inner(status, user_id, is_gift, attendee_email, attendee_phone, buyer_email, buyer_phone, created_at)")
      .eq("event_id", event_id).eq("event_tickets.status", "paid");
    if (error) throw error;
    const forms: FormRow[] = (rows ?? []).map((r: any) => ({
      id: r.id, token: r.access_token, submitted: !!r.submitted_at, linkSentAt: r.link_sent_at, reminderSentAt: r.reminder_sent_at,
      log: Array.isArray(r.outreach_log) ? r.outreach_log : [], isGift: !!r.event_tickets.is_gift,
      email: (r.event_tickets.attendee_email || r.event_tickets.buyer_email || "").trim().toLowerCase(),
      ownEmail: !!(r.event_tickets.attendee_email || "").trim(),
      phone: r.event_tickets.attendee_phone || (r.event_tickets.attendee_email ? "" : r.event_tickets.buyer_phone) || "",
      userId: r.event_tickets.is_gift ? null : r.event_tickets.user_id, createdAt: r.event_tickets.created_at,
    }));

    const groups = groupRecipients(forms, mode, Date.now(), form_id);
    const resend = new Resend(Deno.env.get("RESEND_API_KEY"));
    const stamp = new Date().toISOString();
    let sent = 0;
    const results: { email: string; sms: string }[] = [];

    for (const g of groups) {
      // Claim first, so two clicks (or the automatic send and a click) cannot both send.
      const ids = g.forms.map((f) => f.id);
      let claim = admin.from("event_intake_forms").update(mode === "unsent" ? { link_sent_at: stamp } : { reminder_sent_at: stamp }).in("id", ids);
      if (mode === "unsent") claim = claim.is("link_sent_at", null);
      else {
        const cutoff = new Date(Date.now() - (mode === "one" ? 60_000 : REMINDER_GAP_MS)).toISOString();
        claim = claim.or(`reminder_sent_at.is.null,reminder_sent_at.lt.${cutoff}`);
        if (mode === "reminder") claim = claim.is("submitted_at", null);
      }
      const { data: claimed, error: claimError } = await claim.select("id");
      if (claimError) throw claimError;
      if (!claimed?.length) continue;

      const link = `${SITE}/events/print-requests/${g.primary.token}`;
      let emailResult = "no_email";
      if (g.email) {
        try {
          const r: any = await resend.emails.send({ from: FROM, to: [g.email], subject: GUEST_FORM_SUBJECT, html: guestFormEmailHtml({ link }), text: guestFormPlainText(link) });
          emailResult = r?.error ? "failed" : "sent";
        } catch { emailResult = "failed"; }
      }
      let smsResult = "no_phone";
      if (g.primary.userId || g.primary.phone) {
        try {
          const { data, error: smsError } = await admin.functions.invoke("send-sms", {
            body: {
              to: g.primary.userId ? { userId: g.primary.userId } : { phone: g.primary.phone },
              templateKey: "admin-custom",
              variables: { customBody: guestFormText(link) },
              idempotencyKey: `event-intake-${mode}-${g.primary.id}-${stamp}`,
              metadata: { source: "event-intake-outreach", event_id, form_id: g.primary.id, mode },
            },
          });
          let reply: any = data;
          if (smsError) { try { reply = await (smsError as any).context?.json(); } catch { reply = null; } }
          const why = String(reply?.error ?? "");
          smsResult = reply?.success === true ? "sent"
            : /no_consent|blocked/.test(why) ? "skipped_no_consent"
            : /No phone/.test(why) ? "no_phone" : "failed";
        } catch { smsResult = "failed"; }
      }
      if (mode === "one" && !g.primary.linkSentAt && (emailResult === "sent" || smsResult === "sent")) {
        await admin.from("event_intake_forms").update({ link_sent_at: stamp }).in("id", ids).is("link_sent_at", null);
      }
      for (const f of g.forms) {
        await admin.from("event_intake_forms")
          .update({ outreach_log: [...f.log, { at: stamp, kind: mode, email: emailResult, sms: smsResult }] }).eq("id", f.id);
      }
      if (emailResult === "sent" || smsResult === "sent") sent += 1;
      results.push({ email: emailResult, sms: smsResult });
    }
    return json({ sent, considered: groups.length, results });
  } catch (e) {
    console.error("event-intake-outreach error", (e as Error).message);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
});
