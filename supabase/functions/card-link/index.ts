// Card-on-file reminders for personal training payments.
//
// send: run once by a one-time managed timer. Claims the reminder, then sends one email and one
//       consent-checked text with the owner's approved wording and a private link.
// open: public, checked by the private link. Makes a fresh Stripe page that only saves a card on
//       the Stripe record stored with that link. It can never charge and returns no personal data.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { cardLinkText, cardLinkUrl, hashToken, newToken, openDecision, sendDecision } from "./rules.ts";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("send"), id: z.string().uuid() }).strict(),
  z.object({ action: z.literal("open"), token: z.string().regex(/^[0-9a-f]{48}$/) }).strict(),
]);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let raw: unknown;
  try { raw = await req.json(); } catch { return json({ error: "Invalid request" }, 400); }
  const parsed = Body.safeParse(raw);
  if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
  const body = parsed.data;

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  try {
    if (body.action === "send") {
      const authFailure = authenticateCronRequest(req);
      if (authFailure) return authFailure;

      const { data: row, error } = await db.from("card_link_requests")
        .select("id,user_id,recipient_name,recipient_email,send_at,claimed_at,completed_at").eq("id", body.id).maybeSingle();
      if (error) throw new Error(error.message);
      const decision = sendDecision(row, new Date());
      // The timer has done its job (or has nothing to do): remove it so it never fires again.
      if (decision !== "too_early") await db.rpc("remove_card_link_timer", { _id: body.id });
      if (decision !== "send" || !row) return json({ success: true, sent: false, reason: decision });

      const token = newToken();
      // Claim first: only one run can win, so the email and text can never go out twice.
      const { data: claimed, error: claimError } = await db.from("card_link_requests")
        .update({ claimed_at: new Date().toISOString(), token_hash: await hashToken(token) })
        .eq("id", row.id).is("claimed_at", null).is("completed_at", null).select("id");
      if (claimError) throw new Error(claimError.message);
      if (!claimed?.length) return json({ success: true, sent: false, reason: "already_sent" });

      const url = cardLinkUrl(token);
      const firstName = row.recipient_name.trim().split(/\s+/)[0];

      let emailSentAt: string | null = null, emailError: string | null = null;
      try {
        const { data, error: mailError } = await db.functions.invoke("send-email", {
          body: { type: "pt_card_on_file_link", to: row.recipient_email, data: { name: firstName, setup_url: url } },
        });
        if (mailError || (data && data.error)) emailError = String(mailError?.message ?? data.error).slice(0, 500);
        else emailSentAt = new Date().toISOString();
      } catch (e) { emailError = String(e).slice(0, 500); }

      let smsResult: string;
      try {
        // Goes through the normal text sender, which checks her consent. Consent is never bypassed.
        const { data, error: smsError } = await db.functions.invoke("send-sms", {
          body: {
            to: { userId: row.user_id }, templateKey: "admin-custom",
            variables: { customBody: cardLinkText(firstName, url) },
            idempotencyKey: `card-link:${row.id}`,
            metadata: { card_link_request_id: row.id },
          },
        });
        const d = (data ?? {}) as Record<string, unknown>;
        smsResult = smsError ? `error: ${smsError.message}` : JSON.stringify({ success: d.success, status: d.status, reason: d.reason ?? d.error ?? null, id: d.id ?? d.messageId ?? null });
      } catch (e) { smsResult = `error: ${String(e)}`; }

      await db.from("card_link_requests").update({ email_sent_at: emailSentAt, email_error: emailError, sms_result: smsResult.slice(0, 500) }).eq("id", row.id);
      return json({ success: true, sent: true, email: !!emailSentAt, sms: smsResult });
    }

    // open
    const { data: row, error } = await db.from("card_link_requests")
      .select("id,stripe_customer_id,completed_at").eq("token_hash", await hashToken(body.token)).maybeSingle();
    if (error) throw new Error(error.message);
    const decision = openDecision(row);
    if (decision.go === "invalid") return json({ go: "invalid" }, 404);
    if (decision.go === "done") return json({ go: "done" });

    const key = Deno.env.get("STRIPE_SECRET_KEY");
    if (!key) throw new Error("Stripe is not configured");
    const stripe = new Stripe(key, { apiVersion: "2025-08-27.basil" });
    const session = await stripe.checkout.sessions.create({
      customer: decision.customer,
      mode: "setup",
      payment_method_types: ["card"],
      metadata: { purpose: "pt_card_on_file", card_link_request_id: row!.id },
      setup_intent_data: { metadata: { type: "pt_card_on_file", card_link_request_id: row!.id } },
      success_url: "https://stormwellnessclub.com/card-added",
      cancel_url: "https://stormwellnessclub.com/card-added?status=cancelled",
    });
    return json({ go: "stripe", url: session.url });
  } catch (err) {
    console.error("[card-link] failed:", err);
    return json({ error: "Something went wrong" }, 500);
  }
});
