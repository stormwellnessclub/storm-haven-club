// Daily pre-charge reminders: monthly dues (3 days), annual dues (14 days) and the
// Annual Club Fee (14 + 3 days). Send-once via payment_renewal_reminders.
//
// Before announcing a charge, Stripe is asked about the subscription itself:
// paused, cancelling or cancelled subscriptions get no email, and the amount is
// Stripe's preview of the real bill (processing fee and tax included).
// Rules and tests: _shared/renewalReminders.ts.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { requireTrustedCaller } from "../_shared/requireTrustedCaller.ts";
import {
  formatLongDate,
  planReminders,
  reminderTargetDates,
  subscriptionWillCharge,
  type FreezeWindow,
} from "../_shared/renewalReminders.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function todayDetroit(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Detroit", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const _auth = await requireTrustedCaller(req);
  if (!_auth.ok) return _auth.response;

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, { apiVersion: "2025-08-27.basil" as never });

  // Optional { "dry_run": true }: report who would be emailed, send nothing.
  let dryRun = false;
  try { dryRun = (await req.json())?.dry_run === true; } catch { /* no body */ }

  const today = todayDetroit();
  const results: Array<Record<string, unknown>> = [];

  try {
    const targets = reminderTargetDates(today);
    const { data: members, error } = await supabase
      .from("members")
      .select(
        "id, first_name, email, is_founding_member, billing_type, status, subscription_status, payment_past_due, next_billing_date, next_annual_fee_date, card_brand, card_last4, stripe_subscription_id, annual_fee_subscription_id",
      )
      .eq("subscription_status", "active")
      .eq("payment_past_due", false)
      .not("status", "in", "(cancelled,suspended,expired,inactive)")
      .or(`next_billing_date.in.(${targets.join(",")}),next_annual_fee_date.in.(${targets.join(",")})`);
    if (error) throw error;

    for (const m of members ?? []) {
      try {
        // Freezes that are approved or running: they pause dues, not the Annual Club Fee.
        const { data: freezeRows } = await supabase
          .from("member_freezes")
          .select("actual_start_date, actual_end_date, requested_start_date, requested_end_date")
          .eq("member_id", m.id)
          .in("status", ["approved", "active"]);
        const freezes: FreezeWindow[] = (freezeRows ?? []).map((f) => ({
          start: (f.actual_start_date ?? f.requested_start_date) as string,
          end: (f.actual_end_date ?? f.requested_end_date ?? null) as string | null,
        }));

        for (const plan of planReminders(m, today, freezes)) {
          const idempotencyKey = `renewal-${m.id}-${plan.reminderType}-${plan.chargeDate}`;
          const { data: existing } = await supabase
            .from("payment_renewal_reminders").select("id").eq("idempotency_key", idempotencyKey).maybeSingle();
          if (existing) { results.push({ member: m.id, skipped: "already_sent", key: idempotencyKey }); continue; }

          const subId = plan.subscription === "dues" ? m.stripe_subscription_id : m.annual_fee_subscription_id;
          if (!subId) { results.push({ member: m.id, skipped: "no_subscription", type: plan.reminderType }); continue; }

          const sub = await stripe.subscriptions.retrieve(subId);
          if (!subscriptionWillCharge(sub as never, plan.chargeDate)) {
            results.push({ member: m.id, skipped: "stripe_will_not_charge", type: plan.reminderType, status: sub.status });
            continue;
          }

          // The exact next bill, as Stripe will charge it.
          let amount: number | null = null;
          try {
            const preview = await stripe.invoices.createPreview({ subscription: subId });
            amount = (preview.amount_due ?? preview.total ?? 0) / 100 || null;
          } catch (e) {
            console.warn("renewal preview failed; sending without an amount", m.id, String(e));
          }

          if (dryRun) {
            results.push({ member: m.id, would_send: plan.emailType, charge_date: plan.chargeDate, amount });
            continue;
          }

          const emailRes = await supabase.functions.invoke("send-email", {
            body: {
              type: plan.emailType,
              to: m.email,
              data: {
                first_name: m.first_name,
                amount,
                charge_date: formatLongDate(plan.chargeDate),
                card_brand: m.card_brand,
                card_last4: m.card_last4,
                idempotencyKey,
              },
            },
          });
          if (emailRes.error) throw emailRes.error;

          await supabase.from("payment_renewal_reminders").insert({
            member_id: m.id,
            reminder_type: plan.reminderType,
            charge_date: plan.chargeDate,
            idempotency_key: idempotencyKey,
          });
          results.push({ member: m.id, sent: plan.emailType, charge_date: plan.chargeDate, amount });
        }
      } catch (e) {
        console.error("renewal row failed", m.id, e);
        results.push({ member: m.id, error: String(e) });
      }
    }

    return new Response(JSON.stringify({ success: true, today, dry_run: dryRun, processed: results.length, results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200,
    });
  } catch (e) {
    console.error("process-renewal-reminders fatal", e);
    return new Response(JSON.stringify({ success: false, error: String(e) }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 500,
    });
  }
});
