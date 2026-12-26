// Gift card online checkout.
// Creates a Stripe PaymentIntent for an online gift card purchase and inserts a
// PENDING gift_cards row. The card is only activated once payment succeeds
// (see confirm-gift-card-purchase). Requires an authenticated buyer.
import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { giftPricingTier, massageGiftPriceCents, memberTierRate } from "../_shared/massageGiftPrice.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const MIN_CENTS = 2500;
const MAX_CENTS = 100000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } },
    );

    // ---- Auth (required) ----
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ success: false, error: "Please sign in to buy a gift card" }, 200);
    const { data: userData, error: userErr } = await supabase.auth.getUser(authHeader.slice(7));
    if (userErr || !userData.user) return json({ success: false, error: "Please sign in to buy a gift card" }, 200);
    const user = userData.user;

    const body = await req.json().catch(() => ({}));
    const amountCents = Math.round(Number(body.amountCents));
    const recipientName = String(body.recipientName ?? "").trim();
    const recipientEmail = String(body.recipientEmail ?? "").trim().toLowerCase();
    const customMessage = String(body.customMessage ?? "").trim().slice(0, 500);
    const serviceLabel = body.serviceLabel ? String(body.serviceLabel).trim().slice(0, 120) : null;
    const purchaserName = String(body.purchaserName ?? "").trim().slice(0, 120);
    const tipCents = Math.max(0, Math.round(Number(body.tipCents) || 0));
    const spaServiceIdRaw = body.spaServiceId ? String(body.spaServiceId) : null;
    const giftOfferIdRaw = body.giftOfferId ? String(body.giftOfferId) : null;
    const scheduledSendAtRaw = body.scheduledSendAt ? String(body.scheduledSendAt) : null;
    // Member pricing is only for the member's own massage ("for me"); gifts for someone else pay the listed price.
    const forSelf = body.forSelf === true;

    // ---- Validation ----
    if (!Number.isFinite(amountCents) || amountCents < MIN_CENTS || amountCents > MAX_CENTS) {
      return json({ success: false, error: `Amount must be between $${MIN_CENTS / 100} and $${MAX_CENTS / 100}` });
    }
    if (tipCents > 50000) return json({ success: false, error: "Tip is too large" });
    // Spa service gifts: price comes from the service record, never the browser.
    let spaServiceId: string | null = null;
    let resolvedServiceLabel = serviceLabel;
    if (spaServiceIdRaw) {
      const { data: svc } = await supabase
        .from("spa_services").select("id, name, price, is_active, category").eq("id", spaServiceIdRaw).maybeSingle();
      // Massages are gifted only through the Seasonal Edit massage gifts; rituals aren't giftable.
      if (svc && ["Massage", "Body Rituals"].includes(String(svc.category))) return json({ success: false, error: "That spa service isn't available as a gift" });
      if (!svc || !svc.is_active) return json({ success: false, error: "That spa service isn't available" });
      if (Math.round(Number(svc.price) * 100) !== amountCents) {
        return json({ success: false, error: "Service price changed — please refresh and try again" });
      }
      spaServiceId = svc.id;
      resolvedServiceLabel = svc.name;
    }
    // Massage gifts: price, name and covered massages come from the offer record, and only while it's on.
    let giftOfferId: string | null = null;
    let coversServiceIds: string[] | null = null;
    let memberPriceNote = "";
    let classOfferKey: string | null = null;
    let memberOnlyUserId: string | null = null;
    let recipientNameFinal = recipientName;
    let recipientEmailFinal = recipientEmail;
    if (giftOfferIdRaw) {
      if (spaServiceIdRaw) return json({ success: false, error: "Choose one gift" });
      const { data: offer } = await supabase
        .from("gift_card_offers")
        .select("id, label, price_cents, covers_service_ids, is_active, starts_at, ends_at, class_offer_key")
        .eq("id", giftOfferIdRaw)
        .maybeSingle();
      const nowMs = Date.now();
      if (
        !offer || !offer.is_active ||
        (offer.starts_at && new Date(offer.starts_at).getTime() > nowMs) ||
        (offer.ends_at && new Date(offer.ends_at).getTime() <= nowMs)
      ) {
        return json({ success: false, error: "That gift is no longer available" });
      }
      // Members pay the gift price less their spa tier discount. Membership comes only from the
      // buyer's own linked account (never an email match), and cancelled memberships don't count.
      const { data: buyerMembership } = await supabase
        .from("members")
        .select("membership_type")
        .eq("user_id", user.id)
        .neq("status", "cancelled")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      // Class gifts sell at the Seasonal Edit class price for everyone (no spa tier discount).
      // Member price applies only when the member is buying the massage for themselves.
      const tierType = giftPricingTier({ forSelf, isClassGift: !!offer.class_offer_key, buyerMembershipType: buyerMembership ? (buyerMembership.membership_type ?? "") : null });
      if (forSelf && !offer.class_offer_key && !buyerMembership) {
        return json({ success: false, error: "Member pricing is only for active members" });
      }
      const expectedCents = massageGiftPriceCents(offer.price_cents, tierType);
      if (expectedCents !== amountCents) {
        return json({ success: false, error: "Gift price changed — please refresh and try again" });
      }
      const rate = memberTierRate(tierType);
      if (tierType != null && rate > 0) {
        memberPriceNote = ` · member price, ${Math.round(rate * 100)}% off $${(offer.price_cents / 100).toFixed(2)}`;
      }
      if (tierType != null) {
        // Member-priced massages belong to the buyer: their own account is the recipient and only they can redeem it.
        memberOnlyUserId = user.id;
        recipientEmailFinal = (user.email ?? "").toLowerCase();
        recipientNameFinal = recipientName || purchaserName || recipientEmailFinal;
      }
      giftOfferId = offer.id;
      classOfferKey = offer.class_offer_key ?? null;
      coversServiceIds = classOfferKey ? null : (offer.covers_service_ids ?? null);
      resolvedServiceLabel = offer.label;
    }
    if (!recipientNameFinal) return json({ success: false, error: "Recipient name is required" });
    if (!EMAIL_RE.test(recipientEmailFinal)) return json({ success: false, error: "Enter a valid recipient email" });

    let scheduledSendAt: Date | null = null;
    if (scheduledSendAtRaw) {
      const d = new Date(scheduledSendAtRaw);
      if (isNaN(d.getTime())) return json({ success: false, error: "Invalid send date" });
      if (d.getTime() > Date.now() + 60_000) {
        if (d.getTime() > Date.now() + 365 * 24 * 60 * 60 * 1000) {
          return json({ success: false, error: "Send date must be within a year" });
        }
        scheduledSendAt = d;
      }
    }

    const buyerEmail = (user.email ?? "").toLowerCase();

    // Buyer profile / member link (best effort)
    const { data: profile } = await supabase
      .from("profiles")
      .select("first_name, last_name, email, phone")
      .eq("user_id", user.id)
      .maybeSingle();
    const { data: member } = await supabase
      .from("members")
      .select("id")
      .eq("user_id", user.id)
      .neq("status", "cancelled")
      .limit(1)
      .maybeSingle();

    const buyerName =
      purchaserName ||
      [profile?.first_name, profile?.last_name].filter(Boolean).join(" ").trim() ||
      buyerEmail;

    // ---- Code + pending row ----
    const { data: codeData, error: codeErr } = await supabase.rpc("generate_gift_card_code");
    if (codeErr) throw codeErr;
    const code = codeData as unknown as string;
    if (!code) throw new Error("Failed to generate gift card code");

    const _exp = new Date(); _exp.setMonth(_exp.getMonth() + 8);
    const expiresAt = _exp.toISOString();

    const { data: card, error: insErr } = await supabase
      .from("gift_cards")
      .insert({
        code,
        amount_cents: amountCents,
        balance_cents: amountCents,
        purchaser_user_id: user.id,
        purchaser_member_id: member?.id ?? null,
        purchaser_name: buyerName,
        purchaser_email: buyerEmail,
        recipient_name: recipientNameFinal,
        recipient_email: recipientEmailFinal,
        member_only_user_id: memberOnlyUserId,
        custom_message: customMessage || null,
        service_label: resolvedServiceLabel,
        spa_service_id: spaServiceId,
        gift_offer_id: giftOfferId,
        covers_service_ids: coversServiceIds,
        class_offer_key: classOfferKey,
        // Massage gifts show the massage, not a dollar amount, so it isn't mistaken for partial credit.
        ...(giftOfferId ? { hide_amount: true } : {}),
        tip_cents: tipCents,
        payment_method: "stripe_online",
        purchase_source: "online",
        status: "pending",
        scheduled_send_at: scheduledSendAt ? scheduledSendAt.toISOString() : null,
        expires_at: expiresAt,
      })
      .select("id, code, amount_cents")
      .single();
    if (insErr) throw insErr;

    // ---- Stripe ----
    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    let customerId: string | undefined;
    if (buyerEmail) {
      const existing = await stripe.customers.list({ email: buyerEmail, limit: 1 });
      customerId = existing.data[0]?.id ??
        (await stripe.customers.create({ email: buyerEmail, name: buyerName })).id;
    }

    const intent = await stripe.paymentIntents.create({
      amount: amountCents + tipCents,
      currency: "usd",
      customer: customerId,
      receipt_email: buyerEmail || undefined,
      automatic_payment_methods: { enabled: true },
      description: `Storm Wellness Club Gift Card${resolvedServiceLabel ? ` — ${resolvedServiceLabel}` : ""} ($${(amountCents / 100).toFixed(2)}${memberPriceNote})${memberOnlyUserId ? " · for the member's own use" : ""}${tipCents ? ` + $${(tipCents / 100).toFixed(2)} therapist tip` : ""}`,
      metadata: {
        purpose: "gift_card",
        gift_card_id: card.id,
        gift_card_code: card.code,
        recipient_email: recipientEmailFinal,
        member_own_use: memberOnlyUserId ? "true" : "false",
        tip_cents: String(tipCents),
      },
    });

    await supabase
      .from("gift_cards")
      .update({ stripe_payment_intent_id: intent.id, payment_reference: intent.id })
      .eq("id", card.id);

    return json({
      success: true,
      giftCardId: card.id,
      clientSecret: intent.client_secret,
      paymentIntentId: intent.id,
      totalCents: amountCents + tipCents,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[CREATE-GIFT-CARD-CHECKOUT] ERROR", msg);
    return json({ success: false, error: msg });
  }
});
