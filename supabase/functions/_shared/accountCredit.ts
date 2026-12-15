// Storm account credit (from gift cards or staff) spent at Stripe Checkout.
// A pending hold is created before the session and tied to it; it becomes
// posted when the session completes and released when it expires or fails.
// deno-lint-ignore-file no-explicit-any

/** Resolve the caller's older pending holds against Stripe before reserving again. */
export async function settleAccountCreditHolds(supabase: any, stripe: any, userId: string) {
  const { data: holds } = await supabase
    .from("account_credit_ledger")
    .select("id, stripe_session_id, created_at")
    .eq("user_id", userId).eq("kind", "spend").eq("status", "pending");
  for (const h of holds ?? []) {
    try {
      if (!h.stripe_session_id) {
        // Session never got created (older than 10 minutes) → release.
        if (Date.now() - new Date(h.created_at).getTime() > 10 * 60_000) {
          await supabase.rpc("set_account_credit_hold", { p_hold_id: h.id, p_status: "released" });
        }
        continue;
      }
      const s = await stripe.checkout.sessions.retrieve(h.stripe_session_id);
      if (s.status === "complete" && (s.payment_status === "paid" || s.payment_status === "no_payment_required")) {
        await supabase.rpc("set_account_credit_hold", { p_hold_id: h.id, p_status: "posted" });
      } else if (s.status === "expired") {
        await supabase.rpc("set_account_credit_hold", { p_hold_id: h.id, p_status: "released" });
      } else if (s.status === "open") {
        // A new checkout replaces an unfinished one: close the old one so credit can't be used twice.
        try { await stripe.checkout.sessions.expire(s.id); } catch (_) { /* already closing */ }
        await supabase.rpc("set_account_credit_hold", { p_hold_id: h.id, p_status: "released" });
      }
    } catch (e) {
      console.error("[accountCredit] settle failed", h.id, (e as any)?.message);
    }
  }
}

/** Hold up to maxCents of the user's credit. Returns { holdId, usedCents }. */
export async function reserveAccountCredit(supabase: any, stripe: any, userId: string, maxCents: number, description: string) {
  await settleAccountCreditHolds(supabase, stripe, userId);
  const { data, error } = await supabase.rpc("reserve_account_credit", {
    p_user_id: userId, p_max_cents: Math.max(0, Math.round(maxCents)), p_description: description,
  });
  if (error) throw error;
  return { holdId: (data?.hold_id as string | null) ?? null, usedCents: Number(data?.used_cents || 0) };
}

/** One-off Stripe coupon covering the credit (plus any promotion discount). */
export async function creditCoupon(stripe: any, amountOffCents: number, name: string) {
  return await stripe.coupons.create({ amount_off: amountOffCents, currency: "usd", duration: "once", name: name.slice(0, 40), max_redemptions: 1 });
}

export async function attachHoldToSession(supabase: any, holdId: string | null, sessionId: string) {
  if (!holdId) return;
  await supabase.rpc("set_account_credit_hold", { p_hold_id: holdId, p_status: "pending", p_session_id: sessionId });
}

export async function releaseHold(supabase: any, holdId: string | null) {
  if (!holdId) return;
  await supabase.rpc("set_account_credit_hold", { p_hold_id: holdId, p_status: "released" });
}

/** Webhook: finalize or release the hold named in session metadata. */
export async function finalizeHoldFromSession(supabase: any, session: any, outcome: "completed" | "expired") {
  const holdId = session?.metadata?.credit_hold_id;
  if (!holdId) return;
  if (outcome === "expired") return releaseHold(supabase, holdId);
  if (session.payment_status === "paid" || session.payment_status === "no_payment_required") {
    await supabase.rpc("set_account_credit_hold", { p_hold_id: holdId, p_status: "posted", p_session_id: session.id });
  }
}
