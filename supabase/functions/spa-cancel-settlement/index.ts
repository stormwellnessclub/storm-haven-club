import { spaFeeRefund, spaCancellationExempt } from '../_shared/spaCancellationPolicy.ts';
import { syncPaymentIntentRefund } from '../_shared/refundSync.ts';
// Staff-only: settle a cancelled spa appointment. Under 24 hours: credit, or refund only with a staff override + reason.
// action "preview" shows the money; "refund" refunds the card minus processing fees;
// "credit" keeps the money on file as a client-only spa credit. Any gift card used is put back either way.
// One settlement per appointment (unique row), so it can never be refunded or credited twice.
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.23.8";
import { hasFullNotice, refundCents, refundFeeCents, settlementBlock } from "./math.ts";

const STAFF = ["super_admin", "admin", "manager", "spa_staff", "front_desk"];
const reply = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const Body = z.object({
  appointmentId: z.string().uuid(),
  action: z.enum(["preview", "refund", "credit", "fee_refund"]),
  override: z.boolean().optional().default(false),
  overrideReason: z.string().trim().max(300).optional(),
  notifyClient: z.boolean().optional().default(true),
});

function detroitStartMs(date: string, time: string): number {
  // Find the UTC instant whose Detroit wall clock equals date+time.
  const guess = Date.parse(`${date}T${time.slice(0, 8).padEnd(8, ":00")}Z`);
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/Detroit", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(guess));
  const g = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second"));
  return guess + (guess - asUtc);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ success: false, error: "Method not allowed" }, 405);
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
    const token = req.headers.get("Authorization")?.replace(/^Bearer /, "") ?? "";
    const { data: auth } = token ? await admin.auth.getUser(token) : { data: { user: null } };
    const caller = auth?.user;
    if (!caller) return reply({ success: false, error: "Please sign in." }, 401);
    const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", caller.id);
    if (!(roles ?? []).some((r: { role: string }) => STAFF.includes(r.role))) return reply({ success: false, error: "Staff only." }, 403);

    const parsed = Body.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return reply({ success: false, error: parsed.error.flatten().fieldErrors }, 400);
    const { appointmentId, action, override, overrideReason, notifyClient } = parsed.data;

    const { data: a } = await admin.from("spa_appointments")
      .select("id, status, appointment_date, appointment_time, cancelled_at, updated_at, amount_paid, payment_method, payment_intent_id, covered_checkout, client_package_id, user_id, service_name, guest_email, guest_phone, client_change_choice, deposit_cents")
      .eq("id", appointmentId).maybeSingle();
    if (!a) return reply({ success: false, error: "Appointment not found." }, 404);

    const { data: existing } = await admin.from("spa_cancellation_settlements").select("*").eq("appointment_id", a.id).maybeSingle();

    const cancelledMs = Date.parse(a.cancelled_at ?? a.updated_at ?? new Date().toISOString());
    const startMs = detroitStartMs(String(a.appointment_date), String(a.appointment_time));
    const fullNotice = a.status !== "cancelled" ? hasFullNotice(startMs, Date.now()) : hasFullNotice(startMs, cancelledMs);

    const cc = (a.covered_checkout ?? {}) as Record<string, unknown>;
    const giftCents = cc.gift_card_code ? Math.round(Number(cc.gift_card_amount ?? 0) * 100) : 0;
    const paidCents = Math.round(Number(['credit','gift_card','mothers_day_voucher','spa_package'].includes(a.payment_method ?? '') ? cc.amount_paid ?? 0 : a.amount_paid ?? 0)*100);

    // Card money still on the Stripe charge (amount received minus anything already refunded).
    let chargedCents = 0;
    let refundedCents = 0;
    let stripeLookupFailed = false;
  let cardLast4: string | null = null;
    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") ?? "", { apiVersion: "2025-08-27.basil" });
    if (a.payment_intent_id && paidCents>0 && a.payment_method!=='spa_package') {
      try {
        const pi = await stripe.paymentIntents.retrieve(a.payment_intent_id, { expand: ["latest_charge"] });
        const ch = pi.latest_charge as Stripe.Charge | null;
        refundedCents = ch?.amount_refunded ?? 0;
        cardLast4 = ch?.payment_method_details?.card?.last4 ?? null;
        chargedCents = Math.max((pi.amount_received ?? 0) - refundedCents, 0);
      } catch (_e) { chargedCents = 0; stripeLookupFailed = true; }
    }
    const feePolicy = !spaCancellationExempt(a.service_name) && !fullNotice;
    const feeRefund = spaFeeRefund(chargedCents, chargedCents+refundedCents);
    const preview = {
      feePolicy, feeRefundCents: feeRefund.refundCents, cancellationFeeCents: feeRefund.cancellationFeeCents,
      feeProcessingCents: feeRefund.processingFeeCents,
      fullNotice,
      status: a.status,
      settled: existing ?? null,
      packageSession: !!a.client_package_id,
      giftCardCents: giftCents,
      paidCents,
      cardChargedCents: chargedCents,
      refundCents: refundCents(chargedCents),
      feeKeptCents: refundFeeCents(chargedCents),
      refundedCents,
      stripeLookupFailed,
      cardLast4,
      // Credit only what is still held: an online card payment counts only what hasn't been refunded already.
      creditCents: a.payment_intent_id ? Math.min(paidCents, chargedCents) : paidCents,
      canRefund: !stripeLookupFailed && chargedCents > 0,
      canCredit: !stripeLookupFailed && ((a.payment_intent_id ? Math.min(paidCents, chargedCents) : paidCents) > 0 || giftCents > 0),
    };
    if (action === "preview") return reply({ success: true, ...preview });

    if (!["cancelled","no_show"].includes(a.status)) return reply({ success: false, error: "Cancel the appointment first." });
    if(action==='fee_refund' && !feePolicy) return reply({success:false,error:'The $50 fee applies only to non-exempt late cancellations or no-shows.'});
    const block = action==='fee_refund' ? null : settlementBlock(action, fullNotice, override, overrideReason);
    if (block) return reply({ success: false, error: block });
    if (existing) return reply({ success: false, error: "This cancellation was already settled." });
    if (preview.stripeLookupFailed) return reply({ success: false, error: "Couldn't check this payment with the card processor. Try again in a minute." });
    if (action === "refund" && !preview.canRefund) return reply({ success: false, error: "There's no online card payment on this booking to refund. Keep it as credit instead." });
    if (action === "credit" && !preview.canCredit) return reply({ success: false, error: "Nothing was paid on this booking." });

    const refundAction = action==='refund'||action==='fee_refund';
    const refundAmount = action==='fee_refund' ? preview.feeRefundCents : preview.refundCents;
    const totalKept = action==='fee_refund' ? feeRefund.cancellationFeeCents+feeRefund.processingFeeCents : preview.feeKeptCents;
    // A saved-card fee still owed on a covered/unpaid booking must be paid or waived by staff first.
    if(action==='fee_refund' && chargedCents<5000){
      const {data:owed,error:feeError}=await admin.from('spa_policy_charges').select('id,status').eq('appointment_id',a.id).in('status',['owed','failed','charging']);
      if(feeError) return reply({success:false,error:'Could not check the cancellation fee.'});
      if(owed?.length) return reply({success:false,error:'Collect or waive the outstanding cancellation fee before finishing the coverage decision.'});
    }
    // Claim the one settlement slot; a second tap or second staff member gets a conflict here.
    const { data: row, error: claimErr } = await admin.from("spa_cancellation_settlements").insert({
      appointment_id: a.id, choice: action, decided_by: caller.id, card_charged_cents: chargedCents,
      refund_cents: refundAction ? refundAmount : 0,
      fee_kept_cents: refundAction ? totalKept : 0, cancellation_fee_cents: action==='fee_refund'?feeRefund.cancellationFeeCents:0,
      is_late_cancel: !fullNotice,
      override_reason: !fullNotice && action === "refund" ? overrideReason ?? null : (overrideReason || null),
    }).select("id").single();
    if (claimErr || !row) return reply({ success: false, error: "This cancellation was already settled." });

    let refundId: string | null = null;
    if (refundAction && refundAmount > 0) {
      try {
        const refund = await stripe.refunds.create({
          payment_intent: a.payment_intent_id!, amount: refundAmount, reason: "requested_by_customer",
          metadata: { reason: action==='fee_refund'?'spa_50_cancellation_fee':fullNotice ? "spa_cancellation_24h_notice" : "spa_late_cancel_override", appointment_id: a.id, fee_kept_cents: String(totalKept) },
        }, { idempotencyKey: `spa-cancel-refund-${a.id}` });
        refundId = refund.id;
        await syncPaymentIntentRefund(admin,stripe,a.payment_intent_id!).catch(e=>console.error('refund sync failed',e instanceof Error?e.message:e));
      } catch (e) {
        await admin.from("spa_cancellation_settlements").delete().eq("id", row.id).eq("status", "processing");
        return reply({ success: false, error: `The card refund didn't go through: ${(e as Error).message}` });
      }
    }

    const { data: done, error: finErr } = await admin.rpc("finish_spa_cancellation_settlement", {
      p_settlement_id: row.id, p_credit_cents: action === "credit" ? preview.creditCents : 0, p_stripe_refund_id: refundId,
    });
    if (finErr) return reply({ success: false, error: `Saved the decision but couldn't finish it: ${finErr.message}` });
    const result = { success: true, action, refundCents: refundAction ? refundAmount : 0, cancellationFeeCents:action==='fee_refund'?feeRefund.cancellationFeeCents:0, ...(done as object) } as Record<string, unknown>;
    if (notifyClient) {
      result.clientNotified = await notifyClientOfSettlement(admin, a, row.id, action, {
        refundCents: refundAmount, creditCents: Number((done as any)?.credit_cents ?? preview.creditCents),
        creditCode: (done as any)?.credit_code ?? null, giftCents: giftCents, last4: cardLast4,
      });
    }
    return reply(result);
  } catch (e) {
    return reply({ success: false, error: (e as Error).message });
  }
});

// One email (existing spa cancellation template) and one consent-checked text telling the client what happened.
async function notifyClientOfSettlement(
  admin: ReturnType<typeof createClient>, a: Record<string, any>, settlementId: string, action: "refund" | "credit" | "fee_refund",
  m: { refundCents: number; creditCents: number; creditCode: string | null; giftCents: number; last4: string | null },
): Promise<boolean> {
  const usd = (c: number) => `$${(c / 100).toFixed(2)}`;
  const when = new Date(`${a.appointment_date}T12:00:00Z`);
  const date = when.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });
  const [h, mi] = String(a.appointment_time).split(":").map(Number);
  const time = `${((h + 11) % 12) + 1}:${String(mi).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
  let outcome = action === "refund" || action==='fee_refund'
    ? `${usd(m.refundCents)} has been refunded to your card${m.last4 ? ` ending ${m.last4}` : ""}. Please allow 5–10 business days.`
    : `${usd(m.creditCents)} in spa credit is on your account for your next visit${m.creditCode ? ` (code ${m.creditCode})` : ""}.`;
  if(action==='fee_refund') outcome+=' A $50 cancellation fee applies; any card processing fees are excluded from the refund.';
  if (m.giftCents > 0) outcome += ` The ${usd(m.giftCents)} from your gift card was put back on it.`;

  let email: string | null = a.guest_email ?? null;
  let phone: string | null = a.guest_phone ?? null;
  if (a.user_id) {
    const { data: p } = await admin.from("profiles").select("email, phone").or(`id.eq.${a.user_id},user_id.eq.${a.user_id}`).limit(1).maybeSingle();
    email = p?.email ?? email; phone = p?.phone ?? phone;
  }
  let sent = false;
  if (email) {
    const { error } = await admin.functions.invoke("send-email", {
      body: { type: "spa_appointment_cancellation", to: email, data: { service: a.service_name, date, time, refundNote: outcome } },
    });
    if (!error) sent = true; else console.error("settlement email failed", error.message);
  }
  if (a.user_id || phone) {
    try {
      await admin.functions.invoke("send-sms", {
        body: {
          to: a.user_id ? { userId: a.user_id } : { phone },
          templateKey: "spa-cancellation-settled",
          variables: { service: a.service_name, date, outcome },
          idempotencyKey: `spa-settled-${a.id}`,
          metadata: { source: "spa-cancel-settlement", appointment_id: a.id },
        },
      });
      sent = true;
    } catch (e) { console.error("settlement text failed", e); }
  }
  if (sent) await admin.from("spa_cancellation_settlements").update({ client_notified_at: new Date().toISOString() }).eq("id", settlementId);
  return sent;
}
