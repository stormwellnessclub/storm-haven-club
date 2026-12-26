// Phase 2C.5B2 — sell a PT package on a named payment plan.
//
// Storm owns the dated schedule: it is calculated and stored on the sale intent
// BEFORE any money moves, then mirrored into Stripe with a subscription schedule
// whose phases produce exactly those dates and amounts. No 30-day approximation.
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { requireStaff } from "../_shared/requireStaff.ts";
import { authenticateCronRequest } from "../_shared/cron-auth.ts";
import { addOneMonth } from "./dates.ts";
import { replaceCancelledSchedule, replacementSchema } from "./replaceCancelledSchedule.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

/** Midday America/Detroit for a YYYY-MM-DD business date, as a unix timestamp. */
function detroitNoonEpoch(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map((v) => parseInt(v, 10));
  return Math.floor(Date.UTC(y, m - 1, d, 16, 0, 0) / 1000);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  // A one-time managed timer may run an owner-approved restart of a cancelled plan, and nothing else.
  if (authenticateCronRequest(req) === null) {
    const json = { ...corsHeaders, "Content-Type": "application/json" };
    try {
      const parsed = replacementSchema.safeParse(await req.json());
      if (!parsed.success) return new Response(JSON.stringify({ error: "Invalid replacement schedule", fields: parsed.error.flatten().fieldErrors }), { status: 400, headers: json });
      return new Response(JSON.stringify(await replaceCancelledSchedule(parsed.data)), { headers: json });
    } catch (err) {
      console.error("[admin-create-pt-payment-plan] timed restart failed:", err);
      return new Response(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }), { status: 400, headers: json });
    }
  }

  const auth = await requireStaff(req, ["super_admin", "admin", "manager"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    if (body?.action === "replace_cancelled_schedule") {
      const parsed = replacementSchema.safeParse(body);
      if (!parsed.success) return new Response(JSON.stringify({ error: "Invalid replacement schedule", fields: parsed.error.flatten().fieldErrors }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
      const result = await replaceCancelledSchedule(parsed.data);
      return new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const {
      userId,
      packId,
      planId = null,
      paymentMethodId,
      activatedAt,
      expiresAt,
      firstAutopayDate = null,
      quantity = 1,
      adminNotes = null,
      testMode = false,
      firstPaymentCents = null,
      firstPaymentMethod = "card",
      firstPaymentReference = null,
      installmentCount = null,
      // Custom plan: no preset template — monthly, total = this sale's price.
      customPlan = false,
      // Manager/admin adjustments to this sale only (catalog stays unchanged).
      priceOverrideCents = null,
      sessionsOverride = null,
      overrideReason = null,
      // Charge payment 1 on firstAutopayDate instead of today (price locked at sale).
      deferFirstPayment = false,
    } = body ?? {};

    if (!userId || !packId || !paymentMethodId || !activatedAt || !expiresAt) {
      throw new Error("userId, packId, paymentMethodId, activatedAt, expiresAt are required");
    }
    if (!planId && !customPlan) throw new Error("A payment plan must be selected");
    if (customPlan && (installmentCount === null || installmentCount === undefined)) {
      throw new Error("Choose the number of months for the custom plan");
    }
    const hasPriceOverride = priceOverrideCents !== null && priceOverrideCents !== undefined;
    const hasSessionsOverride = sessionsOverride !== null && sessionsOverride !== undefined;
    if (hasPriceOverride && (!Number.isInteger(priceOverrideCents) || priceOverrideCents <= 0)) {
      throw new Error("The adjusted price must be more than $0");
    }
    if (hasSessionsOverride && (!Number.isInteger(sessionsOverride) || sessionsOverride < 1 || sessionsOverride > 500)) {
      throw new Error("Sessions must be a whole number from 1 to 500");
    }
    if ((hasPriceOverride || hasSessionsOverride) && !String(overrideReason ?? "").trim()) {
      throw new Error("Add a reason for the price or session change");
    }
    if (hasPriceOverride && !customPlan) {
      throw new Error("A changed price needs a custom payment plan");
    }
    if (!firstAutopayDate) throw new Error("A first autopay date is required");
    if (quantity < 1 || quantity > 20) throw new Error("Invalid quantity");
    if (!["card", "cash", "check", "external"].includes(firstPaymentMethod)) {
      throw new Error("Invalid first payment method");
    }
    const customCount = installmentCount !== null && installmentCount !== undefined;
    if (customCount && (!Number.isInteger(installmentCount) || installmentCount < 2 || installmentCount > 24)) {
      throw new Error("Number of months must be a whole number from 2 to 24");
    }
    const customFirst = firstPaymentCents !== null && firstPaymentCents !== undefined;
    if (customFirst && (!Number.isInteger(firstPaymentCents) || firstPaymentCents < 0)) {
      throw new Error("First payment amount is invalid");
    }
    const todayDetroit = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Detroit" }).format(new Date());
    if (deferFirstPayment) {
      if (firstPaymentMethod !== "card") throw new Error("A later first payment must be charged on the card");
      if (customFirst) throw new Error("A later first payment can't have a custom first amount");
      if (String(firstAutopayDate) <= todayDetroit) throw new Error("Choose a first payment date after today");
    }

    // Verification-only sandbox route. Never used by the live sell dialog; when it
    // is set the function talks exclusively to Stripe's test account, so no real
    // money can move regardless of which customer or card is referenced.
    const stripeKey = testMode
      ? Deno.env.get("STRIPE_TEST_SECRET_KEY")
      : Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) throw new Error(testMode ? "STRIPE_TEST_SECRET_KEY not set" : "STRIPE_SECRET_KEY not set");
    const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } },
    );

    const { data: pack, error: packErr } = await supabase
      .from("pt_packs").select("*").eq("id", packId).maybeSingle();
    if (packErr) throw packErr;
    if (!pack) throw new Error("Pack not found");
    if ((pack as any).allow_payment_plans === false) {
      throw new Error("This package is not sold on payment plans");
    }

    let plan: any = null;
    if (!customPlan) {
      const { data: tpl, error: planErr } = await supabase
        .from("pt_pack_payment_plans").select("*").eq("id", planId).maybeSingle();
      if (planErr) throw planErr;
      if (!tpl) throw new Error("Payment plan not found");
      if (tpl.pack_id !== pack.id) throw new Error("Payment plan does not belong to this package");
      if (!tpl.is_active) throw new Error("Payment plan is archived");
      plan = tpl;
    }
    const planKey: string = plan?.id ?? `custom_${pack.id}`;
    let planName: string = plan?.name ?? `Custom ${installmentCount}-month plan`;
    // Sale packages (Black Friday etc.) can only be sold while their sale runs.
    if ((pack as any).promo_key && (pack as any).sale_ends_at && new Date((pack as any).sale_ends_at) < new Date()) {
      throw new Error("This sale has ended");
    }

    // In sandbox verification the catalogue's live price id is meaningless, so an
    // equivalent test-account price is minted deterministically from the plan.
    const planInterval = plan?.frequency_unit === "week" ? "week" : plan?.frequency_unit === "day" ? "day" : "month";
    const planIntervalCount = (plan?.frequency_interval ?? 1) as number;
    let basePriceId: string = (plan?.stripe_price_id ?? "") as string;
    // Custom plans have no synced price; their exact prices hang off one product per package.
    let customProductId: string | null = null;
    if (!plan) {
      const productId = `pt_pack_${pack.id.replace(/-/g, "")}${testMode ? "_test" : ""}`;
      customProductId = await stripe.products.retrieve(productId)
        .then((p: any) => p.id)
        .catch(async () => {
          const p = await stripe.products.create({
            id: productId,
            name: `Personal Training: ${pack.name}`,
            metadata: { pt_pack_id: pack.id, type: "pt_payment_plan" },
          }).catch(() => stripe.products.retrieve(productId));
          return p.id;
        });
    }
    if (plan && !testMode && !basePriceId) {
      // Plans added without a synced price get one now (same shape as sync-pt-pack-plan-price).
      const created = await stripe.prices.create({
        currency: "usd",
        unit_amount: plan.installment_cents,
        recurring: { interval: planInterval, interval_count: planIntervalCount },
        product_data: { name: `Personal Training: ${pack.name}` },
        nickname: `${pack.name} — ${plan.name}`,
        metadata: { pt_pack_id: pack.id, pt_plan_id: plan.id, installment_total: String(plan.installment_count) },
      }, { idempotencyKey: `pt_plan_base_price:${plan.id}:${plan.installment_cents}` });
      basePriceId = created.id;
      await supabase.from("pt_pack_payment_plans").update({ stripe_price_id: basePriceId }).eq("id", plan.id);
    }
    if (plan && testMode) {
      const testPrice = await stripe.prices.create({
        currency: "usd",
        unit_amount: plan.installment_cents,
        recurring: { interval: planInterval, interval_count: planIntervalCount },
        product_data: { name: `TEST — ${pack.name} · ${plan.name} installment` },
        metadata: { pt_plan_id: plan.id, role: "installment", sandbox: "true" },
      }, { idempotencyKey: `pt_test_price:${plan.id}:${plan.installment_cents}` });
      basePriceId = testPrice.id;
    }



    // Resolve customer stripe id + email
    let email: string | null = null;
    let stripeCustomerId: string | null = null;
    let memberRecordId: string | null = null;
    let nonMemberProfile = false;
    let fullName: string | null = null;

    const { data: m } = await supabase
      .from("members").select("id, email, stripe_customer_id, first_name, last_name")
      .eq("user_id", userId).maybeSingle();
    if (m) {
      email = m.email;
      stripeCustomerId = m.stripe_customer_id;
      memberRecordId = m.id;
      fullName = [(m as any).first_name, (m as any).last_name].filter(Boolean).join(" ") || null;
    }
    if (!email || !stripeCustomerId) {
      const { data: nm } = await supabase
        .from("non_member_profiles").select("email, stripe_customer_id, first_name, last_name")
        .eq("user_id", userId).maybeSingle();
      if (nm) {
        nonMemberProfile = true;
        email = email || (nm as any).email;
        stripeCustomerId = stripeCustomerId || (nm as any).stripe_customer_id;
        fullName = fullName || ([(nm as any).first_name, (nm as any).last_name].filter(Boolean).join(" ") || null);
      }
    }
    if (!email) {
      const { data: p } = await supabase
        .from("profiles").select("email, first_name, last_name")
        .eq("user_id", userId).maybeSingle();
      if (p) {
        email = (p as any).email;
        fullName = fullName || ([(p as any).first_name, (p as any).last_name].filter(Boolean).join(" ") || null);
      }
    }
    if (!email) {
      const { data: authUser } = await supabase.auth.admin.getUserById(userId);
      email = authUser?.user?.email ?? null;
    }
    if (!stripeCustomerId && email) {
      const customers = await stripe.customers.list({ email, limit: 1 });
      if (customers.data.length > 0) stripeCustomerId = customers.data[0].id;
    }
    // No Stripe customer yet (first time this client is billed) — create one on
    // demand and persist it so every later charge reuses the same customer.
    if (!stripeCustomerId) {
      if (!email) throw new Error("This client has no email on file — add an email before selling a payment plan");
      const created = await stripe.customers.create({
        email,
        name: fullName ?? undefined,
        metadata: { user_id: userId, source: "pt_payment_plan" },
      }, { idempotencyKey: `pt_customer:${userId}` });
      stripeCustomerId = created.id;
      if (memberRecordId) {
        await supabase.from("members").update({ stripe_customer_id: stripeCustomerId }).eq("id", memberRecordId);
      } else if (nonMemberProfile) {
        await supabase.from("non_member_profiles").update({ stripe_customer_id: stripeCustomerId }).eq("user_id", userId);
      }
    }

    // One stable reference per sale attempt — retries reuse it end to end.
    const saleRef: string = body.saleRef ?? crypto.randomUUID();

    let futureCount: number = customCount ? installmentCount - 1 : plan.future_installment_count;
    const unitPrice = hasPriceOverride ? priceOverrideCents : pack.price_cents;
    const tentativeDown = customFirst
      ? firstPaymentCents
      : plan ? plan.amount_due_at_sale_cents * quantity : Math.floor((unitPrice * quantity) / installmentCount);

    const { error: intentErr } = await supabase.rpc("pt_open_sale_intent_v2", {
      p_idempotency_key: saleRef,
      p_user_id: userId,
      p_pack_id: pack.id,
      p_quantity: quantity,
      p_payment_method: "payment_plan",
      p_activated_at: activatedAt,
      p_expires_at: expiresAt,
      p_notes: adminNotes,
      p_sale_type: "payment_plan",
      p_installment_count: futureCount + 1,
      p_installment_cents: plan ? plan.installment_cents * quantity : null,
      p_first_installment_date: firstAutopayDate,
      p_amount_due_today_cents: tentativeDown,
      p_payment_plan_template_id: plan?.id ?? null,
      p_price_override_cents: hasPriceOverride ? priceOverrideCents : null,
      p_sessions_override: hasSessionsOverride ? sessionsOverride : null,
      p_override_reason: hasPriceOverride || hasSessionsOverride ? String(overrideReason).trim() : null,
    });
    if (intentErr) throw intentErr;
    // The intent is opened with the service key, so record which staff member approved the change.
    if ((hasPriceOverride || hasSessionsOverride) && auth.userId && auth.userId !== "service_role") {
      await supabase.from("pt_sale_intents").update({ override_by: auth.userId })
        .eq("idempotency_key", saleRef).not("override_at", "is", null);
    }

    // Store the per-sale first-payment choices before the schedule is fixed.
    await supabase.from("pt_sale_intents").update({
      first_payment_override_cents: customFirst ? firstPaymentCents : null,
      installment_count_override: customCount ? installmentCount : null,
      first_payment_method: firstPaymentMethod,
      first_payment_reference: firstPaymentReference || null,
      amount_due_today_cents: tentativeDown,
    }).eq("idempotency_key", saleRef).is("planned_schedule", null);

    // Storm's authoritative dated schedule — validated and stored before any charge.
    const { data: schedRes, error: schedErr } = await supabase.rpc("pt_attach_plan_schedule", {
      p_idempotency_key: saleRef,
      // Deferred: payment 1 falls on firstAutopayDate, so the rest start one month later.
      p_first_autopay: deferFirstPayment ? addOneMonth(firstAutopayDate) : firstAutopayDate,
    });
    if (schedErr) throw schedErr;
    const schedule = (schedRes as any)?.schedule;
    if (!schedule) throw new Error("Payment schedule could not be calculated");
    const scheduleRows: Array<{ installment_number: number; due_date: string; amount_cents: number }> =
      schedule.installments ?? [];
    const futureRows = scheduleRows.filter((r) => r.installment_number > 0);
    futureCount = Number(schedule.future_installment_count ?? futureRows.length);
    const totalCents: number = Number(schedule.total_cents);
    if (!plan) planName = schedule.plan_name ?? planName;

    const scheduleCustom = !!schedule.first_payment_custom;
    const downCents: number = schedule.amount_due_at_sale_cents;
    const installmentCents: number = schedule.installment_cents;
    const finalCents: number = schedule.final_installment_cents;
    // Custom schedules are priced as whole amounts (quantity 1); template schedules per unit.
    const itemQty = scheduleCustom ? 1 : quantity;
    const unitInstallment = scheduleCustom ? installmentCents : plan!.installment_cents;
    const unitFinal = scheduleCustom ? finalCents : plan!.final_installment_cents;

    // Card processing fee is added to every card charge (same gross-up as pay-in-full):
    // fee = ceil((amount + 30) / 0.971) - amount. Cash/external first payments carry no fee.
    const feeFor = (c: number) => (c > 0 ? Math.ceil((c + 30) / 0.971) - c : 0);
    const chargeFirstOnCard = firstPaymentMethod === "card";
    const downChargeCents = deferFirstPayment ? 0 : chargeFirstOnCard ? downCents + feeFor(downCents) : downCents;

    // 1) Amount due at sale — charged on the card, or recorded as received in person/externally.
    let downPaymentIntentId: string | null = null;
    if (downCents > 0 && chargeFirstOnCard && !deferFirstPayment) {
      const pi = await stripe.paymentIntents.create({
        amount: downChargeCents,
        currency: "usd",
        customer: stripeCustomerId,
        payment_method: paymentMethodId,
        confirm: true,
        off_session: true,
        // The fee is named in the description and metadata so Stripe and the revenue
        // report show it as a payment processing fee, not training income.
        description: `Personal Training: ${quantity} × ${pack.name} — ${planName} · payment 1 of ${futureCount + 1}` +
          (feeFor(downCents) > 0 ? ` (includes $${(feeFor(downCents) / 100).toFixed(2)} processing fee)` : ""),
        metadata: {
          type: "pt_payment_plan_down_payment",
          base_amount: String(downCents),
          processing_fee: String(feeFor(downCents)),
          pt_pack_id: pack.id,
          pt_plan_id: plan?.id ?? "custom",
          user_id: userId,
          member_id: memberRecordId ?? "",
          pt_sale_ref: saleRef,
        },
      }, { idempotencyKey: `pt_plan_down:${saleRef}` });
      if (pi.status !== "succeeded") throw new Error(`Card was not charged (status: ${pi.status})`);
      downPaymentIntentId = pi.id;
    }

    await supabase.rpc("pt_record_sale_payment", {
      p_idempotency_key: saleRef,
      p_stripe_payment_intent_id: downPaymentIntentId ??
        (deferFirstPayment ? `deferred:${saleRef}` : chargeFirstOnCard ? `pt_plan:${saleRef}` : `${firstPaymentMethod}:${saleRef}`),
      p_amount_cents: downChargeCents,
    });

    // 2) Future installments — a subscription schedule starting on the chosen date.
    //    Phases mirror Storm's amounts exactly; the last installment may differ by
    //    the rounding remainder, so it gets its own phase when it does.
    const planMeta: Record<string, string> = {
      type: "pt_payment_plan",
      pt_pack_id: pack.id,
      pt_plan_id: plan?.id ?? "custom",
      pt_plan_name: planName,
      installment_total: String(futureCount + 1),
      user_id: userId,
      member_id: memberRecordId ?? "",
      sold_by: auth.userId,
      quantity: String(quantity),
      pt_sale_ref: saleRef,
    };

    const interval = planInterval;
    const intervalCount = planIntervalCount;

    let productId: string;
    if (customProductId) {
      productId = customProductId;
    } else {
      const basePriceObj = await stripe.prices.retrieve(basePriceId);
      productId = typeof basePriceObj.product === "string" ? basePriceObj.product : (basePriceObj.product as any).id;
    }

    const recurringPrice = async (unitCents: number, role: string) => {
      const p = await stripe.prices.create({
        product: productId,
        currency: "usd",
        unit_amount: unitCents,
        recurring: { interval, interval_count: intervalCount },
        nickname: `${pack.name} — ${planName}`,
        metadata: { pt_plan_id: plan?.id ?? "custom", pt_pack_id: pack.id, role },
      }, { idempotencyKey: `pt_plan_${role}_price:${testMode ? "test:" : ""}${planKey}:${interval}:${intervalCount}:${unitCents}` });
      return p.id;
    };

    // Template schedules reuse the plan's synced price; custom first payments mint exact prices.
    const installmentPriceId = scheduleCustom
      ? await recurringPrice(unitInstallment, "custom_installment")
      : basePriceId;
    let finalPriceId = installmentPriceId;
    if (finalCents !== installmentCents) {
      finalPriceId = await recurringPrice(unitFinal, scheduleCustom ? "custom_final" : "final_installment");
    }

    // Recurring fee item on its own "Payment processing fee" product, so every
    // installment invoice names the fee line plainly (Stripe and revenue reports).
    const FEE_PRODUCT_ID = "pt_payment_processing_fee";
    const feeProductId = await stripe.products.retrieve(FEE_PRODUCT_ID)
      .then((p: any) => p.id)
      .catch(async () => {
        const p = await stripe.products.create({
          id: FEE_PRODUCT_ID, name: "Payment processing fee",
          metadata: { role: "processing_fee", type: "processing_fee" },
        }).catch(() => stripe.products.retrieve(FEE_PRODUCT_ID));
        return p.id;
      });
    const feePriceFor = async (feeCents: number) => {
      const p = await stripe.prices.create({
        product: feeProductId,
        currency: "usd",
        unit_amount: feeCents,
        recurring: { interval, interval_count: intervalCount },
        nickname: "Payment processing fee",
        metadata: { pt_plan_id: plan?.id ?? "custom", role: "processing_fee", type: "processing_fee" },
      }, { idempotencyKey: `pt_plan_fee_price:${testMode ? "test:" : ""}${feeProductId}:${interval}:${intervalCount}:${feeCents}` });
      return p.id;
    };
    const itemsFor = async (priceId: string, phaseCents: number) => {
      const items: any[] = [{ price: priceId, quantity: itemQty }];
      const fee = feeFor(phaseCents);
      if (fee > 0) items.push({ price: await feePriceFor(fee), quantity: 1 });
      return items;
    };

    // Phase metadata is copied onto the subscription when the phase starts. Without
    // it the installment invoice reaches the webhook looking like a membership
    // invoice and never reaches the PT reconciliation branch.
    const phases: any[] = [];
    if (deferFirstPayment && downCents > 0) {
      const firstPriceId = downCents === installmentCents
        ? installmentPriceId
        : await recurringPrice(downCents, "custom_first");
      phases.push({
        items: await itemsFor(firstPriceId, downCents),
        iterations: 1,
        proration_behavior: "none",
        metadata: planMeta,
      });
    }
    if (futureCount > 1) {
      phases.push({
        items: await itemsFor(installmentPriceId, installmentCents),
        iterations: futureCount - 1,
        proration_behavior: "none",
        metadata: planMeta,
      });
    }
    if (futureCount >= 1) {
      phases.push({
        items: await itemsFor(finalPriceId, finalCents),
        iterations: 1,
        proration_behavior: "none",
        metadata: planMeta,
      });
    }

    let stripeScheduleId: string | null = null;
    if (phases.length > 0) {
      const sched = await stripe.subscriptionSchedules.create({
        customer: stripeCustomerId,
        start_date: detroitNoonEpoch(deferFirstPayment ? firstAutopayDate : futureRows[0].due_date),
        end_behavior: "cancel",
        default_settings: {
          default_payment_method: paymentMethodId,
          collection_method: "charge_automatically",
        },
        phases,
        metadata: planMeta,
      }, { idempotencyKey: `pt_plan_sched:${saleRef}` });
      stripeScheduleId = sched.id;
    }

    // 3) Finalize the sold package(s) through the sanctioned path.
    const { data: finalizeRes, error: finalizeErr } = await supabase.rpc("pt_finalize_package_sale", {
      p_idempotency_key: saleRef,
      p_actor: auth.userId === "service_role" ? null : auth.userId,
    });
    if (finalizeErr) throw finalizeErr;
    const passIds = ((finalizeRes as any)?.pass_ids ?? []) as string[];
    if (passIds.length === 0) throw new Error("Package finalization returned no packages");

    const { error: linkErr } = await supabase.rpc("pt_link_payment_plan", {
      p_pass_ids: passIds,
      p_subscription_id: stripeScheduleId ?? `pt_plan:${saleRef}`,
      p_total_installments: futureCount + 1,
      p_installments_paid: deferFirstPayment ? 0 : 1,
      p_installment_cents: installmentCents,
      p_total_cents: totalCents,
      p_next_payment_date: deferFirstPayment ? firstAutopayDate : futureRows[0]?.due_date ?? null,
      p_status: "active",
    });
    if (linkErr) console.error("Failed to link payment plan:", linkErr.message);

    // 4) Materialize Storm's dated installment rows onto the sold agreement.
    const { error: matErr } = await supabase.rpc("pt_materialize_plan_installments", {
      p_idempotency_key: saleRef,
      p_subscription_id: stripeScheduleId,
    });
    if (matErr) console.error("Failed to materialize installments:", matErr.message);

    // Plans with a session release list start with only the first payment's sessions.
    const { error: holdErr } = await supabase.rpc("pt_plan_apply_session_hold", { p_idempotency_key: saleRef });
    if (holdErr) console.error("Failed to hold plan sessions:", holdErr.message);

    if (deferFirstPayment) {
      // Payment 1 is collected by the schedule on its own date, not at sale.
      const { error: defErr } = await supabase.from("pt_payment_plan_installments")
        .update({ due_date: firstAutopayDate, status: "scheduled", paid_at: null, paid_via: null,
          stripe_payment_intent_id: null, stripe_subscription_id: stripeScheduleId })
        .in("pass_id", passIds).eq("installment_number", 0);
      if (defErr) console.error("Failed to schedule first payment:", defErr.message);
      await supabase.from("pt_passes")
        .update({ payment_plan_next_payment_date: firstAutopayDate, payment_plan_installments_paid: 0 })
        .in("id", passIds);
    } else {
      // Note how the first payment was received (card, cash, check, external).
      await supabase.from("pt_payment_plan_installments")
        .update({ paid_via: firstPaymentReference ? `${firstPaymentMethod}: ${firstPaymentReference}` : firstPaymentMethod })
        .in("pass_id", passIds).eq("installment_number", 0);
    }

    // Record which card the future installments will be collected on, so staff
    // see the real card on the schedule instead of guessing from the default.
    try {
      const pmDetails = await stripe.paymentMethods.retrieve(paymentMethodId);
      await supabase
        .from("pt_payment_plan_installments")
        .update({
          payment_method_id: paymentMethodId,
          payment_method_brand: pmDetails.card?.brand ?? null,
          payment_method_last4: pmDetails.card?.last4 ?? null,
        })
        .in("pass_id", passIds)
        .in("status", chargeFirstOnCard && !deferFirstPayment ? ["scheduled", "paid"] : ["scheduled"]);
    } catch (e) {
      console.error("Could not stamp card on installments:", (e as Error).message);
    }


    return new Response(
      JSON.stringify({
        success: true,
        sale_ref: saleRef,
        schedule_id: stripeScheduleId,
        pass_ids: passIds,
        schedule,
        charged_today_cents: downChargeCents,
        total_cents: totalCents,
        final_payment_date: schedule.final_payment_date,
        first_autopay_date: schedule.first_autopay_date,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    console.error("admin-create-pt-payment-plan error:", e);
    return new Response(
      JSON.stringify({ success: false, error: (e as Error).message }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
