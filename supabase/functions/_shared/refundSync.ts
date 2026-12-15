// Copies what Stripe has refunded on a charge onto the app's payment records.
//
// Refunds start in several places (admin screens, spa cancellations, the Stripe
// dashboard). All of them end here, from the webhook and the nightly
// reconciliation, so the records always follow Stripe's running total and a
// replay changes nothing. Revenue itself comes from revenue_ledger, not from here.
//
// A refunded dues payment does not reopen the month as owed: whether a refunded
// member still owes is a staff decision.

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;

export interface RefundSyncResult {
  charges: number;
  payments: number;
}

export async function syncChargeRefund(supabase: Row, charge: Row, refundedAt?: string | null): Promise<RefundSyncResult> {
  const result: RefundSyncResult = { charges: 0, payments: 0 };
  const refunded = Number(charge?.amount_refunded) || 0;
  if (!charge?.id || refunded <= 0) return result;
  const total = Number(charge.amount_captured || charge.amount) || 0;
  const status = refunded >= total ? "refunded" : "partially_refunded";
  const at = refundedAt ?? new Date().toISOString();
  const piId = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id ?? null;

  if (piId) {
    const { data, error } = await supabase.from("manual_charges")
      .select("id, status, metadata, refunded_at, refund_method").eq("stripe_payment_intent_id", piId);
    if (error) throw error;
    for (const row of data ?? []) {
      if (row.status === status && Number(row.metadata?.refunded_cents) === refunded) continue;
      const { error: updErr } = await supabase.from("manual_charges").update({
        status,
        refunded_at: row.refunded_at ?? at,
        refund_method: row.refund_method ?? "stripe",
        metadata: { ...(row.metadata ?? {}), refunded_cents: refunded },
        updated_at: new Date().toISOString(),
      }).eq("id", row.id);
      if (updErr) throw updErr;
      result.charges++;
    }
  }

  const { data: attempts, error: attErr } = await supabase.from("payment_attempts")
    .select("id, metadata").eq("stripe_charge_id", charge.id).eq("status", "succeeded");
  if (attErr) throw attErr;
  for (const row of attempts ?? []) {
    if (Number(row.metadata?.refunded_cents) === refunded) continue;
    const { error: updErr } = await supabase.from("payment_attempts").update({
      metadata: { ...(row.metadata ?? {}), refunded_cents: refunded, refund_status: status, refunded_at: row.metadata?.refunded_at ?? at },
    }).eq("id", row.id);
    if (updErr) throw updErr;
    result.payments++;
  }
  return result;
}

/** Same, starting from a PaymentIntent (right after an admin refund). */
export async function syncPaymentIntentRefund(supabase: Row, stripe: Row, paymentIntentId: string): Promise<RefundSyncResult> {
  const pi = await stripe.paymentIntents.retrieve(paymentIntentId, { expand: ["latest_charge"] });
  if (!pi.latest_charge || typeof pi.latest_charge !== "object") return { charges: 0, payments: 0 };
  return await syncChargeRefund(supabase, pi.latest_charge);
}
