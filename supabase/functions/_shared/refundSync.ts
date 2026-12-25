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

/** What a refund of a gift card's own purchase does to the card (null = nothing new). */
export function giftCardRefundChange(card: Row, refundedCents: number, chargeTotalCents: number, at: string): Row | null {
  const before = Number(card?.refunded_cents) || 0;
  if (refundedCents <= before) return null;
  const value = Number(card?.amount_cents) || 0;
  const full = refundedCents >= chargeTotalCents || (value > 0 && refundedCents >= value);
  if (full) {
    return {
      refunded_cents: refundedCents,
      payment_hold_reason: card.payment_hold_reason ?? "refunded",
      payment_hold_at: card.payment_hold_at ?? at,
    };
  }
  // Already on hold (a dispute is open): record the refund, the hold keeps it unspendable.
  if (card.payment_hold_reason) return { refunded_cents: refundedCents };
  return {
    refunded_cents: refundedCents,
    balance_cents: Math.max(0, (Number(card.balance_cents) || 0) - (refundedCents - before)),
  };
}

/** What a dispute on a gift card's own purchase does to the card (null = nothing new). */
export function giftCardDisputeChange(card: Row, disputeStatus: string, at: string): Row | null {
  const current = card?.payment_hold_reason ?? null;
  if (disputeStatus === "won" || disputeStatus === "warning_closed") {
    return current === "disputed" ? { payment_hold_reason: null, payment_hold_at: null } : null;
  }
  if (current === "refunded" || current === "dispute_lost") return null;
  const reason = disputeStatus === "lost" || disputeStatus === "charge_refunded" ? "dispute_lost" : "disputed";
  if (current === reason) return null;
  return { payment_hold_reason: reason, payment_hold_at: card.payment_hold_at ?? at };
}

/** Put gift cards bought with a disputed payment on hold; release them if the club wins. */
export async function syncGiftCardDispute(supabase: Row, paymentIntentId: string, disputeStatus: string): Promise<number> {
  const { data: cards, error } = await supabase.from("gift_cards")
    .select("id, payment_hold_reason, payment_hold_at").eq("stripe_payment_intent_id", paymentIntentId);
  if (error) throw error;
  let changed = 0;
  for (const card of cards ?? []) {
    const change = giftCardDisputeChange(card, disputeStatus, new Date().toISOString());
    if (!change) continue;
    const { error: updErr } = await supabase.from("gift_cards")
      .update({ ...change, updated_at: new Date().toISOString() }).eq("id", card.id);
    if (updErr) throw updErr;
    changed++;
  }
  return changed;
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

  // A gift card bought with this payment loses the refunded value, and a fully refunded
  // card is put on hold so it can no longer be spent.
  if (piId) {
    const { data: cards, error: gcErr } = await supabase.from("gift_cards")
      .select("id, amount_cents, balance_cents, refunded_cents, payment_hold_reason, payment_hold_at")
      .eq("stripe_payment_intent_id", piId);
    if (gcErr) throw gcErr;
    for (const card of cards ?? []) {
      const change = giftCardRefundChange(card, refunded, total, at);
      if (!change) continue;
      const { error: updErr } = await supabase.from("gift_cards")
        .update({ ...change, updated_at: new Date().toISOString() }).eq("id", card.id);
      if (updErr) throw updErr;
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
