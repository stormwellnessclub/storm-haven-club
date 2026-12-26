// Lets the person who bought a gift card check, re-send or email themselves a copy of it.
// Only the linked buyer account may act; rules live in ./rules.ts.
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { z } from "npm:zod@3.25.76";
import { buyerActionBlock, type BuyerAction } from "./rules.ts";

const Body = z.object({
  giftCardId: z.string().uuid(),
  action: z.enum(["check", "send_recipient", "send_me"]),
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(url, key, { auth: { persistSession: false } });

    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: auth, error: authErr } = token ? await admin.auth.getUser(token) : { data: null, error: new Error("no token") } as any;
    const user = auth?.user;
    if (authErr || !user) return json({ success: false, error: "Please sign in again." }, 401);

    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ success: false, error: parsed.error.flatten().fieldErrors }, 400);
    const { giftCardId, action } = parsed.data;

    const { data: card, error: cardErr } = await admin.from("gift_cards")
      .select("id, code, amount_cents, status, purchaser_user_id, purchaser_name, recipient_name, recipient_email, custom_message, expires_at, email_sent_at, scheduled_send_at, service_label, hide_amount, tip_cents, payment_hold_reason")
      .eq("id", giftCardId).maybeSingle();
    if (cardErr) throw cardErr;

    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { count, error: countErr } = await admin.from("email_audit_log").select("id", { count: "exact", head: true })
      .eq("email_type", "gift_card_delivery").eq("template_data->>buyerSendCardId", giftCardId).gte("created_at", since);
    if (countErr) throw countErr; // never send when the daily limit can't be checked
    const sendsToday = count ?? 0;

    const block = (a: BuyerAction) => buyerActionBlock(card, user.id, a, sendsToday);

    if (action === "check") {
      if (!card || card.purchaser_user_id !== user.id) return json({ success: true, download: block("download"), sendRecipient: block("send_recipient"), sendMe: block("send_me") });
      return json({
        success: true,
        download: block("download"), sendRecipient: block("send_recipient"), sendMe: block("send_me"),
        senderName: card.purchaser_name || "", myEmail: user.email ?? "",
      });
    }

    const reason = block(action);
    if (reason) return json({ success: false, error: reason });
    const to = action === "send_me" ? String(user.email ?? "").trim() : String(card!.recipient_email ?? "").trim();
    if (!to) return json({ success: false, error: action === "send_me" ? "Your account has no email address." : "This gift card has no recipient email." });

    const r = await fetch(`${url}/functions/v1/send-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        type: "gift_card_delivery", to,
        data: {
          name: card!.recipient_name, recipientName: card!.recipient_name,
          senderName: card!.purchaser_name || "A Storm Wellness Club member",
          customMessage: card!.custom_message || "", code: card!.code,
          amount: (Number(card!.amount_cents) / 100).toFixed(2),
          serviceLabel: card!.service_label || "", hideAmount: card!.hide_amount === true,
          expiresAt: card!.expires_at, tipCents: Number(card!.tip_cents) || 0,
          buyerSendCardId: card!.id, buyerSend: action, buyerUserId: user.id,
        },
      }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d?.success !== true || d?.skipped) {
      console.error("[gift-card-buyer] send failed", r.status, d?.error ?? d?.skipped);
      return json({ success: false, error: "The email didn't send. Please try again in a moment." });
    }
    // Keep the original send time; only fill it in when the gift had never been emailed.
    if (action === "send_recipient" && !card!.email_sent_at) {
      const nowIso = new Date().toISOString();
      await admin.from("gift_cards").update({ email_sent_at: nowIso, delivered_at: nowIso }).eq("id", card!.id).is("email_sent_at", null);
    }
    return json({ success: true, sentTo: to });
  } catch (e) {
    console.error("[gift-card-buyer]", (e as Error).message);
    return json({ success: false, error: "Something went wrong. Please try again." }, 500);
  }
});
