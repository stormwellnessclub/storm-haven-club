// One reminder, by email and text, for someone who started reserving an event place and did not finish.
// Called only by the one-time timer set when the reservation was started (internal token).
// Sends nothing while reminders are switched off (owner has not approved the wording).
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { Resend } from "npm:resend@2.0.0";
import { z } from "npm:zod@3";
import { isValidInternalToken, presentedInternalToken } from "../_shared/internalTaskToken.ts";
import { sendMarketingEmail } from "../_shared/marketingEmail.ts";
import { checkoutReminderEmailHtml, checkoutReminderSubject, checkoutReminderText } from "../_shared/eventCheckoutReminderEmail.ts";
import { eventDayLabel, skipReason } from "./rules.ts";

const FROM = "Storm Wellness Club <hello@stormwellnessclub.com>";
const SITE = "https://stormwellnessclub.com";
const Body = z.object({ id: z.string().uuid() });
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (!(await isValidInternalToken(presentedInternalToken(req)))) return json({ error: "Forbidden" }, 403);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);

  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const sb = createClient(url, key, { auth: { persistSession: false } });
  const now = new Date().toISOString();

  // Claim the line so a repeated call can never send twice.
  const { data: row } = await sb.from("event_checkout_reminders")
    .update({ processed_at: now }).eq("id", parsed.data.id).eq("status", "waiting").is("processed_at", null)
    .select("id, event_id, ticket_id, email").maybeSingle();
  if (!row) return json({ ok: true, skipped: "already_handled" });

  const finish = (patch: Record<string, unknown>) => sb.from("event_checkout_reminders").update(patch).eq("id", row.id);

  try {
    const [{ data: settings }, { data: event }, { data: ticket }, { data: paid, error: paidErr }, { count: sold, error: soldErr }] = await Promise.all([
      sb.from("event_checkout_reminder_settings").select("enabled").maybeSingle(),
      sb.from("events").select("slug, title, status, starts_at, capacity").eq("id", row.event_id).maybeSingle(),
      row.ticket_id
        ? sb.from("event_tickets").select("user_id, buyer_first_name, buyer_phone").eq("id", row.ticket_id).maybeSingle()
        : Promise.resolve({ data: null }),
      sb.from("event_tickets").select("user_id, buyer_email, attendee_email").eq("event_id", row.event_id).eq("status", "paid").limit(2000),
      sb.from("event_tickets").select("id", { count: "exact", head: true }).eq("event_id", row.event_id).eq("status", "paid"),
    ]);
    // If we cannot tell who has paid, say nothing rather than remind someone who reserved.
    if (paidErr || soldErr || !event) {
      await finish({ status: "skipped", skip_reason: "lookup_failed" });
      return json({ ok: true, skipped: "lookup_failed" });
    }
    const hasPaidPlace = (paid ?? []).some((t: any) =>
      (t.buyer_email ?? "").trim().toLowerCase() === row.email ||
      (t.attendee_email ?? "").trim().toLowerCase() === row.email ||
      (!!ticket?.user_id && t.user_id === ticket.user_id));
    const reason = skipReason({
      enabled: settings?.enabled === true,
      eventStatus: event.status,
      eventStartsAt: event.starts_at,
      hasPaidPlace,
      placesLeft: typeof event.capacity === "number" ? event.capacity - (sold ?? 0) : null,
    }, Date.now());
    if (reason) {
      await finish({ status: "skipped", skip_reason: reason });
      return json({ ok: true, skipped: reason });
    }

    const day = eventDayLabel(event.starts_at);
    const link = `${SITE}/events/${event.slug}`;
    const patch: Record<string, unknown> = { status: "sent" };

    const mail: any = await sendMarketingEmail(sb, new Resend(Deno.env.get("RESEND_API_KEY")), {
      from: FROM, to: [row.email], subject: checkoutReminderSubject(event.title),
      html: checkoutReminderEmailHtml({ firstName: ticket?.buyer_first_name ?? "", eventTitle: event.title, day, link }),
    });
    if (!mail?.error && !mail?.skipped) patch.email_sent_at = new Date().toISOString();

    if (ticket?.buyer_phone) {
      const r = await fetch(`${url}/functions/v1/send-sms`, {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          templateKey: "admin-custom", idempotencyKey: `evt-checkout:${row.id}`,
          to: ticket.user_id ? { userId: ticket.user_id, phone: ticket.buyer_phone } : { phone: ticket.buyer_phone },
          variables: { customBody: checkoutReminderText(event.title, day, link) }, metadata: { kind: "event_checkout_reminder" },
        }),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d?.success !== false && !d?.error) patch.sms_sent_at = new Date().toISOString();
    }
    if (!patch.email_sent_at && !patch.sms_sent_at) { patch.status = "skipped"; patch.skip_reason = "no_consent_or_unsubscribed"; }
    await finish(patch);
    return json({ ok: true, status: patch.status });
  } catch (e) {
    console.error("[event-checkout-reminder]", (e as Error).message);
    await finish({ status: "skipped", skip_reason: "error" });
    return json({ error: "Reminder failed" }, 500);
  }
});
