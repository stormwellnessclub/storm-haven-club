import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";
import { addOneMonth } from "./dates.ts";

export const replacementSchema = z.object({
  action: z.literal("replace_cancelled_schedule"),
  passId: z.string().uuid(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  installmentCents: z.number().int().positive(),
  feeCents: z.number().int().nonnegative(),
  count: z.number().int().min(1).max(24),
  remainingCents: z.number().int().positive(),
  // Owner-approved only: restart the plan before the client has saved a card, so the payments can be tracked.
  allowNoCard: z.boolean().optional(),
}).strict();

export function replacementTerms(input: unknown, today: string) {
  const terms = replacementSchema.parse(input);
  if (terms.startDate <= today) throw new Error("Replacement must start after today; no immediate collection is allowed");
  if (terms.installmentCents * terms.count !== terms.remainingCents) throw new Error("Installments must exactly equal the approved remaining training balance");
  const epoch = (date: string) => {
    const [y, m, d] = date.split("-").map(Number);
    const timestamp = Date.UTC(y, m - 1, d, 16) / 1000;
    if (new Date(timestamp * 1000).toISOString().slice(0, 10) !== date) throw new Error("Invalid billing date");
    return timestamp;
  };
  let endDate = terms.startDate;
  for (let i = 0; i < terms.count; i++) endDate = addOneMonth(endDate);
  return { ...terms, start: epoch(terms.startDate), end: epoch(endDate) };
}

/** The unpaid installments on file must be exactly the ones the new schedule will collect. */
export function assertInstallmentsMatch(rows: Array<{ due_date: string; amount_cents: number }>, terms: { startDate: string; count: number; remainingCents: number }) {
  if (rows.length !== terms.count) throw new Error(`Club records show ${rows.length} unpaid installments, not ${terms.count}`);
  const total = rows.reduce((sum, r) => sum + r.amount_cents, 0);
  if (total !== terms.remainingCents) throw new Error("Unpaid installments on file do not equal the approved remaining balance");
  let due = terms.startDate;
  for (const row of [...rows].sort((a, b) => a.due_date.localeCompare(b.due_date))) {
    if (row.due_date !== due) throw new Error(`Installment due ${row.due_date} does not match the new billing date ${due}`);
    due = addOneMonth(due);
  }
}

export function selectReplacementCard<T extends { id: string; created: number; customer: unknown }>(cards: T[], customer: string, previouslySelected: string | null, defaultId: string | null): T | null {
  const eligible = cards.filter((card) => card.customer === customer);
  return eligible.find((card) => card.id === previouslySelected)
    ?? eligible.find((card) => card.id === defaultId)
    ?? eligible.sort((a, b) => b.created - a.created)[0]
    ?? null;
}

/**
 * How the new schedule collects. With a card it is pinned to that card. With no card it is only
 * allowed when explicitly approved, and then uses whichever card the client saves later as their default.
 */
export function replacementCollection(cardId: string | null, allowNoCard: boolean) {
  if (cardId) return { default_payment_method: cardId, collection_method: "charge_automatically" as const };
  if (!allowNoCard) throw new Error("No saved card on this Stripe customer; add a card before restarting training autopay");
  return { collection_method: "charge_automatically" as const };
}

// Staff-only continuation of an existing package, never a new sale or charge.
export async function replaceCancelledSchedule(body: unknown) {
  const terms = replacementTerms(body, new Intl.DateTimeFormat("en-CA", { timeZone: "America/Detroit" }).format(new Date()));
  const key = Deno.env.get("STRIPE_SECRET_KEY");
  if (!key) throw new Error("Stripe is not configured");
  const stripe = new Stripe(key, { apiVersion: "2025-08-27.basil" });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: pass, error } = await db.from("pt_passes").select("id,user_id,pack_name,stripe_subscription_id,payment_plan_subscription_id").eq("id", terms.passId).single();
  if (error || !pass) throw new Error("Existing training package not found");
  const { data: unpaid, error: unpaidError } = await db.from("pt_payment_plan_installments")
    .select("id,due_date,amount_cents").eq("pass_id", pass.id).in("status", ["scheduled", "pending", "failed", "past_due"]);
  if (unpaidError) throw new Error("Unpaid installments could not be read");
  assertInstallmentsMatch(unpaid ?? [], terms);
  const old = await stripe.subscriptionSchedules.retrieve(pass.payment_plan_subscription_id);
  if (old.status !== "canceled") throw new Error("Only a cancelled schedule can be replaced; inspect existing autopay first");
  const oldSubId = typeof old.subscription === "string" ? old.subscription : old.subscription?.id;
  if (!oldSubId || oldSubId !== pass.stripe_subscription_id) throw new Error("Original training subscription does not match the package");
  const sub = await stripe.subscriptions.retrieve(oldSubId);
  if (sub.status !== "canceled") throw new Error("Original training subscription must be cancelled");
  const customer = typeof old.customer === "string" ? old.customer : old.customer.id;
  const { data: first, error: firstError } = await db.from("pt_payment_plan_installments").select("payment_method_id").eq("pass_id", pass.id).eq("installment_number", 0).single();
  if (firstError || !first?.payment_method_id) throw new Error("No previously selected training card");
  const currentCustomer = await stripe.customers.retrieve(customer);
  if (currentCustomer.deleted) throw new Error("Stripe customer no longer exists");
  const defaultCard = currentCustomer.invoice_settings.default_payment_method;
  const defaultId = typeof defaultCard === "string" ? defaultCard : defaultCard?.id ?? null;
  const cards: Stripe.PaymentMethod[] = [];
  for await (const card of stripe.paymentMethods.list({ customer, type: "card", limit: 100 })) cards.push(card);
  const method = selectReplacementCard(cards, customer, first.payment_method_id, defaultId);
  const collection = replacementCollection(method?.id ?? null, terms.allowNoCard === true);
  const meta = { ...old.metadata, ...sub.metadata, type: "pt_payment_plan", user_id: pass.user_id, pt_pass_id: pass.id, replacement_of: old.id, remaining_training_cents: String(terms.remainingCents) };
  const base = sub.items.data.find((item: Stripe.SubscriptionItem) => item.price.metadata.role !== "processing_fee");
  if (!base) throw new Error("Original training product not found");
  const product = typeof base.price.product === "string" ? base.price.product : base.price.product.id;
  await stripe.products.retrieve("pt_payment_processing_fee");
  const reference = `pt_replace:${pass.id}:${terms.startDate}:${terms.remainingCents}:${terms.feeCents}`;
  const price = await stripe.prices.create({ product, currency: "usd", unit_amount: terms.installmentCents, recurring: { interval: "month" }, nickname: `${pass.pack_name} remaining training installment`, metadata: { role: "installment", pt_pass_id: pass.id } }, { idempotencyKey: `${reference}:base` });
  const fee = await stripe.prices.create({ product: "pt_payment_processing_fee", currency: "usd", unit_amount: terms.feeCents, recurring: { interval: "month" }, metadata: { role: "processing_fee", type: "processing_fee" } }, { idempotencyKey: `${reference}:fee` });
  const schedule = await stripe.subscriptionSchedules.create({
    customer, start_date: terms.start, end_behavior: "cancel",
    default_settings: collection,
    phases: [{ items: [{ price: price.id, quantity: 1 }, { price: fee.id, quantity: 1 }], end_date: terms.end, proration_behavior: "none", metadata: meta }],
    metadata: meta,
  }, { idempotencyKey: reference });
  if (schedule.status !== "not_started" || schedule.subscription !== null || schedule.phases[0].start_date !== terms.start || schedule.phases[0].end_date !== terms.end) throw new Error(`Inspect created schedule ${schedule.id}: unexpected start or status`);
  // Link the new schedule, or its payments could never be matched to the package.
  // Installments first: if a step fails, the package still points at the old plan and the same call can be repeated.
  const { error: rowsError } = await db.from("pt_payment_plan_installments").update({
    stripe_subscription_id: schedule.id, payment_method_id: method?.id ?? null,
    payment_method_brand: method?.card?.brand ?? null, payment_method_last4: method?.card?.last4 ?? null,
  }).in("id", (unpaid ?? []).map((r: { id: string }) => r.id));
  if (rowsError) throw new Error(`Schedule ${schedule.id} was created but its installments were not linked; run this again: ${rowsError.message}`);
  const { error: passError } = await db.from("pt_passes").update({
    stripe_subscription_id: schedule.id, payment_plan_subscription_id: schedule.id,
    payment_plan_status: "active", payment_plan_next_payment_date: terms.startDate,
  }).eq("id", pass.id);
  if (passError) throw new Error(`Schedule ${schedule.id} was created but the package was not linked; run this again: ${passError.message}`);
  return { success: true, scheduleId: schedule.id, subscriptionId: null, startDate: terms.startDate, count: terms.count, installmentCents: terms.installmentCents, feeCents: terms.feeCents, noChargeToday: true, cardOnFile: !!method };
}