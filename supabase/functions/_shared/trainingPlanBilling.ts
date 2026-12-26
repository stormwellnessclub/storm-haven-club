// Personal training payment plans are paid through Stripe subscriptions, on the
// same customer and card as club dues. Ending a membership must never stop them.
import { getInvoiceSubscriptionId } from "./stripeInvoice.ts";

// deno-lint-ignore no-explicit-any
type Any = any;

export interface TrainingBilling {
  /** Subscription and schedule ids that belong to training plans. */
  ids: Set<string>;
  /** Training subscriptions or schedules that will still bill. */
  live: string[];
  /** True while training money is still to be collected, so saved cards must stay. */
  keepCards: boolean;
}

const OPEN_INSTALLMENTS = ["scheduled", "pending", "failed", "past_due"];
const ENDED = ["canceled", "incomplete_expired"];
const idOf = (v: Any): string | null => (typeof v === "string" ? v : v?.id ?? null);
const isTrainingMeta = (m: Any) =>
  String(m?.type ?? "").startsWith("pt_") || !!(m?.pt_pack_id || m?.pt_plan_id || m?.pt_pass_id || m?.pt_sale_ref);

export function isTrainingSubscription(sub: Any): boolean {
  return isTrainingMeta(sub?.metadata) || (sub?.items?.data ?? []).some((i: Any) => isTrainingMeta(i.price?.metadata));
}

export function isTrainingInvoice(invoice: Any, billing: TrainingBilling): boolean {
  const subId = getInvoiceSubscriptionId(invoice);
  if (subId && billing.ids.has(subId)) return true;
  return isTrainingMeta(invoice?.parent?.subscription_details?.metadata ?? invoice?.subscription_details?.metadata) ||
    isTrainingMeta(invoice?.metadata);
}

/**
 * Finds every training plan on a Stripe customer. Throws when it cannot be sure,
 * so callers must run it before they cancel anything. `membershipIds` are the ids
 * saved as dues or annual fee: only Stripe's own labels can mark those as training.
 */
export async function loadTrainingBilling(stripe: Any, db: Any, customerId: string | null, userId: string | null, membershipIds: Array<string | null | undefined> = []): Promise<TrainingBilling> {
  const ids = new Set<string>();
  const live = new Set<string>();
  let openInstallments = false;

  if (userId) {
    // Older plans may lack Stripe labels; the sold package knows its own ids.
    const { data: passes, error } = await db.from("pt_passes")
      .select("id, stripe_subscription_id, payment_plan_subscription_id").eq("user_id", userId);
    if (error) throw new Error(`Training packages could not be checked: ${error.message}`);
    for (const p of passes ?? []) {
      for (const id of [p.stripe_subscription_id, p.payment_plan_subscription_id]) if (id && !membershipIds.includes(id)) ids.add(id);
    }
    const { data: open, error: openError } = await db.from("pt_payment_plan_installments")
      .select("id").eq("user_id", userId).in("status", OPEN_INSTALLMENTS).limit(1);
    if (openError) throw new Error(`Training payments could not be checked: ${openError.message}`);
    openInstallments = (open ?? []).length > 0;
  }

  if (customerId) {
    // A plan that has not billed yet exists only as a schedule.
    const schedules = await stripe.subscriptionSchedules.list({ customer: customerId, limit: 100 });
    for (const s of schedules.data) {
      const subId = idOf(s.subscription);
      const training = ids.has(s.id) || (!!subId && ids.has(subId)) || isTrainingMeta(s.metadata) ||
        (s.phases ?? []).some((p: Any) => isTrainingMeta(p.metadata));
      if (!training) continue;
      ids.add(s.id);
      if (subId) ids.add(subId);
      if (s.status === "active" || s.status === "not_started") live.add(subId ?? s.id);
    }
    const subs = await stripe.subscriptions.list({ customer: customerId, status: "all", limit: 100 });
    if (subs.has_more || schedules.has_more) throw new Error("Too many Stripe subscriptions to check safely");
    for (const s of subs.data) {
      const scheduleId = idOf(s.schedule);
      if (!ids.has(s.id) && !(scheduleId && ids.has(scheduleId)) && !isTrainingSubscription(s)) continue;
      ids.add(s.id);
      if (ENDED.includes(s.status)) live.delete(s.id);
      else live.add(s.id);
    }
  }
  return { ids, live: [...live], keepCards: live.size > 0 || openInstallments };
}
