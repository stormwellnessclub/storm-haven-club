import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { handleEventInvoicePayment, handleEventInvoiceRefund, handleEventInvoicePaymentFailed } from "../_shared/eventFinancialsWebhook.ts";
import { finalizeManualChargeFromIntent } from "../_shared/manualChargeLedger.ts";
import { invoiceServicePeriod } from "../_shared/invoicePeriod.ts";
import { completeSpaGuestCheckout } from "../_shared/spaGuestCompletion.ts";
import { kidsCareRenewalPeriod } from "../_shared/kidsCareRenewal.ts";
import { getInvoicePaymentIntentId, getLinePriceId, isAnnualFeeInvoice, isKidsCareInvoice as isKidsCareBill } from "../_shared/stripeInvoice.ts";
import { syncChargeRefund, syncGiftCardDispute } from "../_shared/refundSync.ts";
import { finalizeHoldFromSession } from "../_shared/accountCredit.ts";
import { enteredMonthlyRenewal } from "./monthlyRenewal.ts";

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, stripe-signature',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const logStep = (step: string, details?: unknown) => {
  const detailsStr = details ? ` - ${JSON.stringify(details)}` : '';
  console.log(`[STRIPE-WEBHOOK] ${step}${detailsStr}`);
};

const logError = (error: unknown, context?: string) => {
  const errorMessage = error instanceof Error ? error.message : String(error);
  const errorStack = error instanceof Error ? error.stack : undefined;
  const contextStr = context ? `[${context}] ` : '';
  console.error(`[STRIPE-WEBHOOK] ERROR ${contextStr}${errorMessage}`, errorStack || '');
};

// ──────────────────────────────────────────────────────────────────────────────
// Past-due dunning helpers (see plan: payment_dunning_state + 5-touch sequence)
// ──────────────────────────────────────────────────────────────────────────────
type DunningSupabase = ReturnType<typeof createClient>;

async function upsertDunningOnFailure(
  supabase: DunningSupabase,
  args: {
    member: { id: string; email?: string | null; first_name?: string | null; last_name?: string | null };
    invoice: Stripe.Invoice;
    failureReason?: string | null;
    failureCode?: string | null;
    subscriptionType?: string | null;
  }
) {
  const { member, invoice, failureReason, failureCode, subscriptionType } = args;
  try {
    // Only run dunning for the recurring monthly dues subscription, not annual fee one-offs
    if (subscriptionType === 'annual_fee') {
      logStep('Dunning skipped (annual_fee invoice)', { invoiceId: invoice.id });
      return;
    }

    const nowIso = new Date().toISOString();

    // 1. Flip past_due flag on member (separate from members.status)
    const { error: flagErr } = await supabase
      .from('members')
      .update({
        payment_past_due: true,
        payment_past_due_since: nowIso,
        updated_at: nowIso,
      })
      .eq('id', member.id)
      .eq('payment_past_due', false); // only set since-time on transition
    if (flagErr) logError(flagErr, 'DUNNING_FLAG_UPDATE');

    // Ensure flag is set even if the transition update matched 0 rows
    await supabase
      .from('members')
      .update({ payment_past_due: true })
      .eq('id', member.id)
      .eq('payment_past_due', false);

    // 2. Upsert dunning state row
    const { data: existing } = await supabase
      .from('payment_dunning_state')
      .select('id, emails_sent, status')
      .eq('member_id', member.id)
      .eq('stripe_invoice_id', invoice.id)
      .maybeSingle();

    const emailsSent: Array<{ day: number; sent_at: string }> = Array.isArray(existing?.emails_sent)
      ? (existing!.emails_sent as Array<{ day: number; sent_at: string }>)
      : [];

    const payload = {
      member_id: member.id,
      stripe_invoice_id: invoice.id,
      stripe_subscription_id: (getInvoiceSubscriptionId(invoice) as string) || null,
      stripe_customer_id: (invoice.customer as string) || null,
      amount_cents: invoice.amount_due || 0,
      currency: invoice.currency || 'usd',
      failure_reason: failureReason || null,
      failure_code: failureCode || null,
      status: 'active',
      updated_at: nowIso,
    };

    const { error: upsertErr } = await supabase
      .from('payment_dunning_state')
      .upsert(payload, { onConflict: 'member_id,stripe_invoice_id' });
    if (upsertErr) {
      logError(upsertErr, 'DUNNING_STATE_UPSERT');
      return;
    }

    // 3. Send Day 0 email (idempotent: skip if already in emails_sent)
    const day0AlreadySent = emailsSent.some((e) => e.day === 0);
    if (day0AlreadySent) {
      logStep('Dunning Day 0 already sent — skipping', { memberId: member.id, invoiceId: invoice.id });
      return;
    }
    if (!member.email) {
      logStep('Dunning Day 0 skipped — no email', { memberId: member.id });
      return;
    }

    const firstName = member.first_name || 'Member';
    const { error: emailErr } = await supabase.functions.invoke('send-email', {
      body: {
        type: 'dunning_day_0',
        to: member.email,
        data: {
          first_name: firstName,
          amount: (invoice.amount_due || 0) / 100,
          decline_reason: failureReason || 'the card on file could not be charged',
          invoice_id: invoice.id,
        },
      },
    });
    if (emailErr) {
      logError(emailErr, 'DUNNING_DAY_0_EMAIL');
      return;
    }

    emailsSent.push({ day: 0, sent_at: nowIso });
    await supabase
      .from('payment_dunning_state')
      .update({ emails_sent: emailsSent })
      .eq('member_id', member.id)
      .eq('stripe_invoice_id', invoice.id);

    logStep('Dunning Day 0 sent', { memberId: member.id, invoiceId: invoice.id });
  } catch (err) {
    logError(err, 'DUNNING_ON_FAILURE');
  }
}

/**
 * Billing-driven membership status change, through the database's guarded rule:
 * only active -> past_due and past_due -> active; frozen, cancelled, expired and
 * pending-activation members are never touched. Never throws.
 */
async function applyBillingStatus(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  memberId: string,
  target: 'active' | 'past_due',
  reason: string,
  stripeEventId: string | null,
): Promise<string> {
  try {
    const { data, error } = await supabase.rpc('apply_billing_status_change', {
      p_member_id: memberId,
      p_target: target,
      p_reason: reason,
      p_stripe_event_id: stripeEventId,
      p_changed_by: 'stripe',
    });
    if (error) {
      logError(error, 'APPLY_BILLING_STATUS');
      return 'error';
    }
    logStep('Billing status change', { memberId, target, reason, result: data });
    return String(data);
  } catch (err) {
    logError(err, 'APPLY_BILLING_STATUS');
    return 'error';
  }
}

async function markDunningRecovered(
  supabase: DunningSupabase,
  args: { member: { id: string; email?: string | null; first_name?: string | null }; invoice: Stripe.Invoice }
) {
  const { member, invoice } = args;
  try {
    const nowIso = new Date().toISOString();

    // 1. Mark any active dunning rows for this invoice as recovered
    const { data: dunningRows, error: selErr } = await supabase
      .from('payment_dunning_state')
      .select('id, status')
      .eq('member_id', member.id)
      .eq('stripe_invoice_id', invoice.id);

    if (selErr) {
      logError(selErr, 'DUNNING_RECOVERY_SELECT');
    }

    const wasActive = (dunningRows || []).some((r: { status: string }) => r.status === 'active');

    if (wasActive) {
      await supabase
        .from('payment_dunning_state')
        .update({ status: 'recovered', recovered_at: nowIso, updated_at: nowIso })
        .eq('member_id', member.id)
        .eq('stripe_invoice_id', invoice.id);
    }

    // 2. Clear past_due flag IF no other active dunning rows remain for this member
    const { data: otherActive } = await supabase
      .from('payment_dunning_state')
      .select('id')
      .eq('member_id', member.id)
      .eq('status', 'active')
      .limit(1);

    if (!otherActive || otherActive.length === 0) {
      await supabase
        .from('members')
        .update({ payment_past_due: false, payment_past_due_since: null, updated_at: nowIso })
        .eq('id', member.id);
    }

    // 3. Send recovery email only if we just recovered an active dunning row
    if (wasActive && member.email) {
      const firstName = member.first_name || 'Member';
      const { error: emailErr } = await supabase.functions.invoke('send-email', {
        body: {
          type: 'dunning_recovered',
          to: member.email,
          data: {
            first_name: firstName,
            amount: (invoice.amount_paid || invoice.amount_due || 0) / 100,
          },
        },
      });
      if (emailErr) logError(emailErr, 'DUNNING_RECOVERY_EMAIL');
      else logStep('Dunning recovery email sent', { memberId: member.id, invoiceId: invoice.id });
    }
  } catch (err) {
    logError(err, 'DUNNING_RECOVERY');
  }
}
// ──────────────────────────────────────────────────────────────────────────────


// Credit allocations by tier
const TIER_CREDITS: Record<string, { class: number; red_light: number; dry_cryo: number }> = {
  silver: { class: 0, red_light: 0, dry_cryo: 0 },
  gold: { class: 0, red_light: 4, dry_cryo: 2 },
  platinum: { class: 0, red_light: 6, dry_cryo: 4 },
  diamond: { class: 10, red_light: 10, dry_cryo: 6 },
};

// Processing fee calculation: covers Stripe's 2.9% + $0.30
function calculateProcessingFee(amountInCents: number): number {
  if (amountInCents <= 0) return 0;
  const totalCents = Math.ceil((amountInCents + 30) / 0.971);
  return totalCents - amountInCents;
}

// Cache the Processing Fee product ID
let processingFeeProductId: string | null = null;

async function getOrCreateProcessingFeeProduct(stripe: Stripe): Promise<string> {
  if (processingFeeProductId) return processingFeeProductId;
  const products = await stripe.products.search({ query: "name:'Processing Fee' AND active:'true'", limit: 1 });
  if (products.data.length > 0) {
    processingFeeProductId = products.data[0].id;
    return processingFeeProductId!;
  }
  const product = await stripe.products.create({
    name: 'Processing Fee',
    description: 'Card processing fee (2.9% + $0.30)',
    metadata: { type: 'processing_fee' },
  });
  processingFeeProductId = product.id;
  return processingFeeProductId!;
}

async function getOrCreateRecurringProcessingFeePrice(
  stripe: Stripe,
  baseAmountCents: number,
  interval: 'month' | 'year'
): Promise<string | null> {
  const feeCents = calculateProcessingFee(baseAmountCents);
  if (feeCents <= 0) return null;
  const productId = await getOrCreateProcessingFeeProduct(stripe);
  const existingPrices = await stripe.prices.list({ product: productId, type: 'recurring', active: true, limit: 100 });
  const matchingPrice = existingPrices.data.find((p: Stripe.Price) => p.unit_amount === feeCents && p.recurring?.interval === interval);
  if (matchingPrice) return matchingPrice.id;
  const price = await stripe.prices.create({
    product: productId,
    unit_amount: feeCents,
    currency: 'usd',
    recurring: { interval },
    metadata: { type: 'processing_fee', base_amount: String(baseAmountCents) },
  });
  return price.id;
}

async function addRecurringProcessingFeeItems(
  stripe: Stripe,
  items: Array<{ price: string; quantity?: number }>
): Promise<Array<{ price: string; quantity?: number }>> {
  const result = [...items];
  for (const item of items) {
    try {
      const basePrice = await stripe.prices.retrieve(item.price);
      const baseAmount = basePrice.unit_amount || 0;
      const interval = (basePrice.recurring?.interval as 'month' | 'year') || 'year';
      const feePriceId = await getOrCreateRecurringProcessingFeePrice(stripe, baseAmount, interval);
      if (feePriceId) {
        result.push({ price: feePriceId, quantity: 1 });
        logStep(`Added recurring processing fee: ${feePriceId} (${calculateProcessingFee(baseAmount)}¢ per ${interval})`);
      }
    } catch (e) {
      logStep(`Warning: Could not add processing fee for price ${item.price}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return result;
}

// Helper to get tier name from membership type
function getTierName(membershipType: string): string {
  const normalized = membershipType.toLowerCase().trim();
  if (normalized.includes("diamond")) return "diamond";
  if (normalized.includes("platinum")) return "platinum";
  if (normalized.includes("gold")) return "gold";
  return "silver";
}

// Class pass details - Fixed to use pilates_cycling category for broader matching
const CLASS_PASS_CONFIG: Record<string, { category: string; classes: number; validityDays: number }> = {
  'single_pilatesCycling': { category: 'pilates_cycling', classes: 1, validityDays: 7 },
  'tenPack_pilatesCycling': { category: 'pilates_cycling', classes: 10, validityDays: 60 },
  'single_cycling': { category: 'pilates_cycling', classes: 1, validityDays: 7 },
  'tenPack_cycling': { category: 'pilates_cycling', classes: 10, validityDays: 60 },
  'single_otherClasses': { category: 'aerobics', classes: 1, validityDays: 7 },
  'tenPack_otherClasses': { category: 'aerobics', classes: 10, validityDays: 60 },
};

// Reverse map: Stripe price ID → { category, passType, isMember, classes, validityDays, label }
const PRICE_ID_MAP: Record<string, {
  productType: 'class_pass' | 'guest_pass' | 'guest_addon';
  category: string;
  passType: string;
  isMember: boolean;
  classes: number;
  validityDays: number;
  label: string;
}> = {
  // Pilates/Cycling
  'price_1SlA2vLyZrsSqLhsBHHWlQPD': { productType: 'class_pass', category: 'pilates_cycling', passType: 'single', isMember: true, classes: 1, validityDays: 7, label: 'Class Pass Single (Member)' },
  'price_1T2XzALyZrsSqLhs1N07i160': { productType: 'class_pass', category: 'pilates_cycling', passType: 'single', isMember: false, classes: 1, validityDays: 7, label: 'Class Pass Single (Non-Member)' },
  'price_1SlA9sLyZrsSqLhsM0X8VDhN': { productType: 'class_pass', category: 'pilates_cycling', passType: 'tenPack', isMember: true, classes: 10, validityDays: 60, label: 'Class Pass 10-Pack (Member)' },
  'price_1T2XzfLyZrsSqLhsd8Gu4c7B': { productType: 'class_pass', category: 'pilates_cycling', passType: 'tenPack', isMember: false, classes: 10, validityDays: 60, label: 'Class Pass 10-Pack (Non-Member)' },
  // Other Classes
  'price_1T2XmKLyZrsSqLhsmtaMSUiF': { productType: 'class_pass', category: 'aerobics', passType: 'single', isMember: true, classes: 1, validityDays: 7, label: 'Other Classes Single (Member)' },
  'price_1SlABFLyZrsSqLhsGOpvWGFE': { productType: 'class_pass', category: 'aerobics', passType: 'single', isMember: false, classes: 1, validityDays: 7, label: 'Other Classes Single (Non-Member)' },
  'price_1T2YiALyZrsSqLhsuJGaqAaK': { productType: 'class_pass', category: 'aerobics', passType: 'tenPack', isMember: true, classes: 10, validityDays: 60, label: 'Other Classes 10-Pack (Member)' },
  'price_1T2XoiLyZrsSqLhsjN7Hb2Lk': { productType: 'class_pass', category: 'aerobics', passType: 'tenPack', isMember: false, classes: 10, validityDays: 60, label: 'Other Classes 10-Pack (Non-Member)' },
  // Guest Pass
  'price_1SxATYLyZrsSqLhs6vDu1QWg': { productType: 'guest_pass', category: 'guest', passType: 'guest_pass', isMember: false, classes: 0, validityDays: 1, label: 'Guest Pass ($60)' },
};

// Helper to return success response (HTTP 200)
const successResponse = (data?: unknown) => {
  return new Response(JSON.stringify({ received: true, ...(data ? { data } : {}) }), {
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    status: 200,
  });
};

// Helper to return error response that Stripe will accept (HTTP 200 with error in body)
const errorResponse = (error: unknown, context?: string) => {
  const errorMessage = error instanceof Error ? error.message : String(error);
  logError(error, context);
  return new Response(JSON.stringify({ 
    received: true, 
    error: errorMessage,
    context: context || 'unknown',
    timestamp: new Date().toISOString(),
  }), {
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    status: 200, // Return 200 so Stripe doesn't retry for non-critical errors
  });
};

type InvoiceChargeType = 'membership_dues' | 'annual_fee' | 'class_pass' | 'guest_pass' | 'pos_other';
type SubscriptionInvoiceType = 'membership_dues' | 'annual_fee';


/**
 * A subscription created by a subscription schedule does not always carry the
 * schedule's metadata. Without it a PT installment invoice looks like an
 * ordinary membership invoice, so the PT branch never runs. Fill the gap from
 * the parent schedule before any routing decision is made.
 */
async function inheritScheduleMetadata(stripe: Stripe, sub: Stripe.Subscription): Promise<void> {
  if (sub.metadata?.type) return;
  const scheduleId = typeof sub.schedule === 'string' ? sub.schedule : (sub.schedule as any)?.id ?? null;
  if (!scheduleId) return;
  try {
    const sched = await stripe.subscriptionSchedules.retrieve(scheduleId);
    if (sched.metadata && Object.keys(sched.metadata).length > 0) {
      sub.metadata = { ...sched.metadata, ...(sub.metadata ?? {}) };
    }
  } catch (_e) {
    // Schedule unreadable — leave metadata as-is and fall through to normal routing.
  }
}



/**
 * Stripe API 2025-08-27.basil dropped `invoice.payment_intent`. The PaymentIntent
 * now hangs off the invoice's payment records, so read every known shape to keep
 * the installment receipt traceable back to the charge.
 */
async function resolveInvoicePaymentIntentId(stripe: Stripe, invoice: Stripe.Invoice): Promise<string | null> {
  const direct = getInvoicePaymentIntentId(invoice);
  if (direct) return direct;
  try {
    // Webhook payloads arrive unexpanded, so the payment records must be fetched.
    const full = await stripe.invoices.retrieve(invoice.id as string, { expand: ['payments'] });
    return getInvoicePaymentIntentId(full as Stripe.Invoice);
  } catch (_e) {
    return null;
  }
}

interface InvoicePaymentDetails {
  paymentIntentId: string | null;
  chargeId: string | null;
  paymentMethodId: string | null;
  paymentMethodType: string | null;
  cardBrand: string | null;
  cardLast4: string | null;
  failureCode: string | null;
  failureMessage: string | null;
  declineCode: string | null;
}

/**
 * Basil webhook invoices carry neither `payment_intent`, `charge` nor any payment
 * error, so card details and decline reasons must be read from the PaymentIntent
 * behind the invoice. Never throws: missing details come back as nulls.
 */
async function resolveInvoicePaymentDetails(stripe: Stripe, invoice: Stripe.Invoice): Promise<InvoicePaymentDetails> {
  const details: InvoicePaymentDetails = {
    paymentIntentId: null, chargeId: null, paymentMethodId: null, paymentMethodType: null,
    cardBrand: null, cardLast4: null, failureCode: null, failureMessage: null, declineCode: null,
  };
  try {
    details.paymentIntentId = await resolveInvoicePaymentIntentId(stripe, invoice);
    if (!details.paymentIntentId) return details;
    const pi = await stripe.paymentIntents.retrieve(details.paymentIntentId, {
      expand: ['latest_charge', 'last_payment_error.payment_method'],
    });
    const charge = (pi.latest_charge && typeof pi.latest_charge === 'object') ? pi.latest_charge as Stripe.Charge : null;
    const err = pi.last_payment_error ?? null;
    const errPm = (err?.payment_method && typeof err.payment_method === 'object') ? err.payment_method : null;
    const card = charge?.payment_method_details?.card ?? errPm?.card ?? null;

    details.chargeId = charge?.id ?? (typeof pi.latest_charge === 'string' ? pi.latest_charge : null);
    details.paymentMethodId = (typeof pi.payment_method === 'string' ? pi.payment_method : pi.payment_method?.id)
      ?? (typeof charge?.payment_method === 'string' ? charge.payment_method : null)
      ?? errPm?.id ?? null;
    details.paymentMethodType = charge?.payment_method_details?.type ?? errPm?.type ?? null;
    details.cardBrand = card?.brand ?? null;
    details.cardLast4 = card?.last4 ?? null;
    details.failureCode = err?.code ?? charge?.failure_code ?? null;
    details.failureMessage = err?.message ?? charge?.failure_message ?? null;
    details.declineCode = err?.decline_code ?? null;
  } catch (e) {
    logError(e, 'RESOLVE_INVOICE_PAYMENT_DETAILS');
  }
  return details;
}

/** Basil moved the billing period from the subscription onto its items. */
function getSubscriptionPeriodEnd(subscription: Stripe.Subscription): number | null {
  return (subscription as unknown as { current_period_end?: number }).current_period_end
    ?? subscription.items?.data?.[0]?.current_period_end
    ?? null;
}

function formatSubscriptionNextBillingDate(subscription: Stripe.Subscription): string {
  const periodEnd = getSubscriptionPeriodEnd(subscription);
  if (!periodEnd) return 'your next billing date';
  return new Date(periodEnd * 1000).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'America/Detroit',
  });
}

const getInvoiceSubscriptionId = (invoice: Stripe.Invoice): string | null => {
  // Stripe API 2025-08-27.basil removed `invoice.subscription`. The subscription now lives on
  // `invoice.parent.subscription_details.subscription`, with a per-line fallback. Read all shapes
  // so this keeps working across API versions.
  const anyInvoice = invoice as any;
  const direct = anyInvoice.subscription as Stripe.Subscription | string | null | undefined;
  const fromDirect = typeof direct === 'string' ? direct : direct?.id ?? null;
  if (fromDirect) return fromDirect;

  const parentSub = anyInvoice.parent?.subscription_details?.subscription;
  const fromParent = typeof parentSub === 'string' ? parentSub : parentSub?.id ?? null;
  if (fromParent) return fromParent;

  for (const line of (anyInvoice.lines?.data ?? [])) {
    const lineSub = line?.parent?.subscription_item_details?.subscription;
    const fromLine = typeof lineSub === 'string' ? lineSub : lineSub?.id ?? null;
    if (fromLine) return fromLine;
  }
  return null;
};

const getInvoiceCustomerId = (invoice: Stripe.Invoice): string | null => {
  const customer = invoice.customer as Stripe.Customer | string | null | undefined;
  return typeof customer === 'string' ? customer : customer?.id ?? null;
};

/**
 * Stripe sends both `invoice.paid` and `invoice.payment_succeeded` for one payment.
 * The unique event_id column doubles as the send-once claim; a failed send gives
 * the claim back so a redelivery can try again.
 */
async function sendInvoiceReceiptOnce(supabase: any, invoiceId: string, body: Record<string, unknown>) {
  const claim = `receipt:${invoiceId}`;
  const { error: claimError } = await supabase.from('processed_webhook_events').insert({
    event_id: claim, event_type: 'receipt_email', processed_at: new Date().toISOString(), processing_result: 'success',
  });
  if (claimError?.code === '23505') {
    logStep("Receipt already sent for this invoice", { invoiceId });
    return;
  }
  if (claimError) logError(claimError, 'RECEIPT_CLAIM');
  const { error } = await supabase.functions.invoke('send-email', { body });
  if (error) {
    await supabase.from('processed_webhook_events').delete().eq('event_id', claim);
    throw error;
  }
}

async function resolveSubscriptionInvoiceMember(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  invoice: Stripe.Invoice,
  selectColumns = 'id, status, email, first_name, last_name, stripe_subscription_id, annual_fee_subscription_id, billing_type, is_founding_member',
): Promise<{ memberData: any | null; subscriptionType: SubscriptionInvoiceType; memberError: unknown | null }> {
  // Legacy Kids Care subscriptions are not membership bills: matching them by
  // customer would log them as dues, grant credits or flag the member past due.
  if (isKidsCareBill(invoice)) return { memberData: null, subscriptionType: 'membership_dues', memberError: null };

  const subscriptionId = getInvoiceSubscriptionId(invoice);
  const customerId = getInvoiceCustomerId(invoice);
  const likelyAnnualFee = isAnnualFeeInvoice(invoice);
  const preferredLookups: Array<{ column: 'stripe_subscription_id' | 'annual_fee_subscription_id'; type: SubscriptionInvoiceType }> = likelyAnnualFee
    ? [{ column: 'annual_fee_subscription_id', type: 'annual_fee' }, { column: 'stripe_subscription_id', type: 'membership_dues' }]
    : [{ column: 'stripe_subscription_id', type: 'membership_dues' }, { column: 'annual_fee_subscription_id', type: 'annual_fee' }];

  let memberError: unknown = null;
  if (subscriptionId) {
    for (const lookup of preferredLookups) {
      const { data, error } = await supabase
        .from('members')
        .select(selectColumns)
        .eq(lookup.column, subscriptionId)
        .maybeSingle();

      if (error) {
        memberError = error;
      } else if (data) {
        return { memberData: data, subscriptionType: lookup.type, memberError: null };
      }
    }
  }

  if (customerId) {
    const { data, error } = await supabase
      .from('members')
      .select(selectColumns)
      .eq('stripe_customer_id', customerId)
      .maybeSingle();

    if (error) {
      return { memberData: null, subscriptionType: likelyAnnualFee ? 'annual_fee' : 'membership_dues', memberError: error };
    }

    if (data) {
      const subscriptionType: SubscriptionInvoiceType = likelyAnnualFee ? 'annual_fee' : 'membership_dues';
      const healColumn = subscriptionType === 'annual_fee' ? 'annual_fee_subscription_id' : 'stripe_subscription_id';
      if (subscriptionId && !data[healColumn]) {
        const { error: healError } = await supabase
          .from('members')
          .update({ [healColumn]: subscriptionId, updated_at: new Date().toISOString() })
          .eq('id', data.id)
          .is(healColumn, null);

        if (healError) {
          logError(healError, 'SUBSCRIPTION_INVOICE_SELF_HEAL');
        } else {
          data[healColumn] = subscriptionId;
          logStep('Self-healed member subscription id from invoice customer fallback', {
            memberId: data.id,
            customerId,
            subscriptionId,
            column: healColumn,
            invoiceId: invoice.id,
          });
        }
      }

      return { memberData: data, subscriptionType, memberError: null };
    }
  }

  return { memberData: null, subscriptionType: likelyAnnualFee ? 'annual_fee' : 'membership_dues', memberError };
}

function normalizeInvoiceChargeType(value: string | null | undefined): InvoiceChargeType | null {
  if (!value) return null;

  const normalized = value.trim().toLowerCase();
  if (normalized === 'membership_dues' || normalized === 'annual_fee' || normalized === 'class_pass' || normalized === 'guest_pass' || normalized === 'pos_other') {
    return normalized;
  }

  if (normalized === 'guest_addon' || normalized.startsWith('pos')) return 'pos_other';
  return null;
}

async function resolveNonSubscriptionChargeType(stripe: Stripe, invoice: Stripe.Invoice): Promise<'class_pass' | 'guest_pass' | 'pos_other'> {
  const lines = invoice.lines?.data ?? [];

  for (const line of lines) {
    const description = line.description?.toLowerCase() ?? '';
    if (description.includes('processing fee')) continue;

    const linePriceId = getLinePriceId(line);
    const mappedPrice = linePriceId ? PRICE_ID_MAP[linePriceId] : undefined;
    if (mappedPrice?.productType === 'class_pass') return 'class_pass';
    if (mappedPrice?.productType === 'guest_pass') return 'guest_pass';

    const priceMetadata = (line as any).price?.metadata ?? {};
    const directPriceType = normalizeInvoiceChargeType(priceMetadata.charge_type ?? priceMetadata.type ?? null);
    if (directPriceType === 'class_pass' || directPriceType === 'guest_pass' || directPriceType === 'pos_other') {
      return directPriceType;
    }

    const priceProduct = (line as any).price?.product ?? (line as any).pricing?.price_details?.product;
    if (typeof priceProduct === 'string') {
      try {
        const product = await stripe.products.retrieve(priceProduct);
        const productType = normalizeInvoiceChargeType(product.metadata?.charge_type ?? product.metadata?.type ?? null);
        if (productType === 'class_pass' || productType === 'guest_pass' || productType === 'pos_other') {
          return productType;
        }
        if (product.metadata?.type === 'processing_fee') continue;
      } catch (productError) {
        logError(productError, 'NON_SUBSCRIPTION_CHARGE_TYPE_PRODUCT_LOOKUP');
      }
    }

    if (description.includes('guest pass')) return 'guest_pass';
    if (description.includes('class pass')) return 'class_pass';
  }

  return 'pos_other';
}

async function upsertNonMemberPaymentAttempt(
  // deno-lint-ignore no-explicit-any
  supabase: any,
  payload: {
    amount: number;
    attemptNumber: number;
    chargeId: string | null;
    currency: string;
    invoiceId: string;
    invoiceNumber: string | null;
    metadata: Record<string, unknown>;
    nonMemberProfileId: string;
    paymentMethodId: string | null;
    paymentMethodType: string | null;
    stripePaymentIntentId: string | null;
    succeededAt: string;
  }
) {
  const dedupeQuery = payload.chargeId
    ? supabase
        .from('payment_attempts')
        .select('id')
        .eq('stripe_charge_id', payload.chargeId)
        .limit(1)
        .maybeSingle()
    : supabase
        .from('payment_attempts')
        .select('id')
        .eq('stripe_invoice_id', payload.invoiceId)
        .eq('status', 'succeeded')
        .eq('attempt_number', payload.attemptNumber)
        .limit(1)
        .maybeSingle();

  const { data: existingAttempt, error: existingAttemptError } = await dedupeQuery;
  if (existingAttemptError) {
    throw existingAttemptError;
  }

  const basePayload = {
    amount: payload.amount,
    attempt_number: payload.attemptNumber,
    currency: payload.currency,
    invoice_id: payload.invoiceId,
    invoice_number: payload.invoiceNumber,
    member_id: null,
    metadata: payload.metadata,
    non_member_profile_id: payload.nonMemberProfileId,
    payment_method_id: payload.paymentMethodId,
    payment_method_type: payload.paymentMethodType,
    status: 'succeeded',
    stripe_charge_id: payload.chargeId,
    stripe_invoice_id: payload.invoiceId,
    stripe_payment_intent_id: payload.stripePaymentIntentId,
    stripe_subscription_id: null,
    succeeded_at: payload.succeededAt,
  };

  if (existingAttempt?.id) {
    const { error } = await supabase
      .from('payment_attempts')
      .update(basePayload)
      .eq('id', existingAttempt.id);

    if (error) throw error;
    return existingAttempt.id;
  }

  const { data: insertedAttempt, error } = await supabase
    .from('payment_attempts')
    .insert(basePayload)
    .select('id')
    .single();

  if (error) throw error;
  return insertedAttempt.id;
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: CORS_HEADERS, status: 204 });
  }

  // Validate environment variables
  const stripeSecretKey = Deno.env.get('STRIPE_SECRET_KEY');
  const webhookSecret = Deno.env.get('STRIPE_WEBHOOK_SECRET');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  
  if (!stripeSecretKey) {
    logError("STRIPE_SECRET_KEY is not configured", "CONFIG");
    return new Response(JSON.stringify({ 
      received: false, 
      error: "Configuration error: STRIPE_SECRET_KEY missing",
      critical: true,
    }), { 
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      status: 200, // Return 200 but mark as critical so it's logged
    });
  }

  if (!webhookSecret) {
    logError("STRIPE_WEBHOOK_SECRET is not configured", "CONFIG");
    return new Response(JSON.stringify({ 
      received: false, 
      error: "Configuration error: STRIPE_WEBHOOK_SECRET missing",
      critical: true,
    }), { 
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      status: 200, // Return 200 but mark as critical
    });
  }

  if (!supabaseUrl || !supabaseServiceKey) {
    logError("Supabase environment variables missing", "CONFIG");
    return new Response(JSON.stringify({ 
      received: false, 
      error: "Configuration error: Supabase credentials missing",
      critical: true,
    }), { 
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      status: 200,
    });
  }

  let stripe = new Stripe(stripeSecretKey, { apiVersion: '2025-08-27.basil' });
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  try {
    const body = await req.text();
    let event: Stripe.Event;

    // Verify webhook signature (mandatory for security)
    const signature = req.headers.get('stripe-signature');
    if (!signature) {
      logError("Missing stripe-signature header", "SECURITY");
      // Return 400 for security-related failures - Stripe should retry with proper signature
      return new Response(JSON.stringify({ 
        received: false, 
        error: "Missing signature header",
        security: true,
      }), { 
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        status: 400,
      });
    }
    
    try {
      // CRITICAL: Use constructEventAsync for Deno's async-only SubtleCrypto environment
      event = await stripe.webhooks.constructEventAsync(body, signature, webhookSecret);
    } catch (signatureError) {
      // A second, sandbox-only endpoint exists for payment-flow verification. Its
      // events are signed with a different secret and must be answered with the
      // test API key; live traffic is unaffected because the live secret is tried first.
      const testWebhookSecrets = [
        Deno.env.get('STRIPE_TEST_WEBHOOK_SECRET'),
        Deno.env.get('STRIPE_TEST_WEBHOOK_SECRET_B3'),
      ].filter(Boolean) as string[];
      const testSecretKey = Deno.env.get('STRIPE_TEST_SECRET_KEY');
      let sandboxEvent: Stripe.Event | null = null;
      if (testSecretKey) {
        for (const secret of testWebhookSecrets) {
          try {
            sandboxEvent = await stripe.webhooks.constructEventAsync(body, signature, secret);
            break;
          } catch (_testSigError) {
            sandboxEvent = null;
          }
        }
      }

      if (!sandboxEvent) {
        logError(signatureError, "SECURITY");
        // Return 401 for invalid signature - security failure
        return new Response(JSON.stringify({
          received: false,
          error: "Invalid signature",
          security: true,
        }), {
          headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          status: 401,
        });
      }
      event = sandboxEvent;
      stripe = new Stripe(testSecretKey!, { apiVersion: '2025-08-27.basil' });
      logStep('Sandbox (test mode) event accepted', { eventId: event.id, type: event.type });
    }

    logStep(`Received event: ${event.type}`, { eventId: event.id });

    // Idempotency: an event is skipped only once it has been FULLY handled
    // ('success'), or while another delivery is actively handling it. A row is
    // claimed as 'processing' before handling and finalized afterwards, so a
    // handler crash leaves it retryable instead of silently marked done.
    const STALE_PROCESSING_MS = 5 * 60 * 1000;
    let existingEventRowId: string | null = null;
    try {
      const { data: existingEvent, error: checkError } = await supabase
        .from('processed_webhook_events')
        .select('id, processed_at, processing_result')
        .eq('event_id', event.id)
        .maybeSingle();

      if (checkError && checkError.code !== 'PGRST116') { // PGRST116 is "not found" which is OK
        logError(checkError, "IDEMPOTENCY_CHECK");
        // Continue processing if check fails (log error but don't block)
      } else if (existingEvent) {
        const ageMs = Date.now() - new Date(existingEvent.processed_at).getTime();
        const inFlight = existingEvent.processing_result === 'processing' && ageMs < STALE_PROCESSING_MS;
        if (existingEvent.processing_result === 'success' || inFlight) {
          logStep(`Event already processed: ${event.id}`, {
            processedAt: existingEvent.processed_at,
            result: existingEvent.processing_result
          });
          return successResponse({
            eventId: event.id,
            eventType: event.type,
            alreadyProcessed: true,
            processedAt: existingEvent.processed_at
          });
        }
        // A previous delivery failed or died mid-handling: handle it again.
        existingEventRowId = existingEvent.id;
        logStep(`Reprocessing event after previous ${existingEvent.processing_result}: ${event.id}`);
      }
    } catch (idempotencyError) {
      logError(idempotencyError, "IDEMPOTENCY_CHECK");
      // Continue processing if idempotency check fails (log error but don't block)
    }

    // Claim the event before handling (race condition protection)
    try {
      if (existingEventRowId) {
        await supabase
          .from('processed_webhook_events')
          .update({ processing_result: 'processing', processed_at: new Date().toISOString() })
          .eq('id', existingEventRowId);
      } else {
        const { error: insertError } = await supabase
          .from('processed_webhook_events')
          .insert({
            event_id: event.id,
            event_type: event.type,
            processed_at: new Date().toISOString(),
            processing_result: 'processing',
            metadata: { received_at: new Date().toISOString() }
          });

        if (insertError) {
          if (insertError.code === '23505') { // Unique violation: a concurrent delivery claimed it
            logStep(`Event claimed by concurrent delivery: ${event.id}`);
            return successResponse({
              eventId: event.id,
              eventType: event.type,
              alreadyProcessed: true
            });
          }
          logError(insertError, "IDEMPOTENCY_STORE");
          // Continue processing even if storing fails
        }
      }
    } catch (storeError) {
      logError(storeError, "IDEMPOTENCY_STORE");
      // Continue processing even if storing fails
    }

    const finalizeEvent = async (result: 'success' | 'failed', errorMessage?: string) => {
      try {
        await supabase
          .from('processed_webhook_events')
          .update({
            processing_result: result,
            processed_at: new Date().toISOString(),
            metadata: { finished_at: new Date().toISOString(), ...(errorMessage ? { error: errorMessage } : {}) },
          })
          .eq('event_id', event.id);
      } catch (finalizeError) {
        logError(finalizeError, "IDEMPOTENCY_FINALIZE");
      }
    };

    const handleEvent = async (): Promise<Response> => {
    switch (event.type) {
      case 'payment_intent.succeeded': {
        try {
          const pi = event.data.object as Stripe.PaymentIntent;
          const md = pi.metadata || {};
          if (md.type === 'spa_guest_checkout' && md.checkout_id) {
            await completeSpaGuestCheckout(supabase, pi);
          }
          // Body Roller presale settled (covers delayed bank transfers).
          if (md.type === 'body_roller_presale' && md.purchase_id) {
            try {
              const paidAt = new Date();
              const expires = new Date(paidAt); expires.setMonth(expires.getMonth() + 6);
              await supabase.from('body_roller_presale_purchases').update({
                status: 'paid', paid_at: paidAt.toISOString(), expires_at: expires.toISOString(),
                stripe_payment_intent_id: pi.id,
              }).eq('id', md.purchase_id).in('status', ['pending', 'processing']);
              logStep('Body Roller presale paid via payment_intent', { purchaseId: md.purchase_id });
            } catch (e) { logError(e, 'BODY_ROLLER_PRESALE_PI'); }
          }
          // Mark abandoned-checkout row completed (MD pack)
          try {
            await supabase
              .from('pending_class_pass_checkouts')
              .update({ status: 'completed', completed_at: new Date().toISOString() })
              .eq('stripe_payment_intent_id', pi.id);
          } catch (_) { /* non-fatal */ }

          if (md.type === 'mothers_day_class_pack' && md.promo === 'mothers_day_2026') {
            logStep("Mother's Day pack PI succeeded — invoking confirm", { piId: pi.id });
            const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
            const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
            const resp = await fetch(`${supabaseUrl}/functions/v1/mothers-day-pack-confirm`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${serviceKey}`,
              },
              body: JSON.stringify({ payment_intent_id: pi.id }),
            });
            const body = await resp.text();
            logStep("Mother's Day confirm response", { status: resp.status, body: body.slice(0, 500) });
          }

          if (md.event_invoice_id) {
            try {
              await handleEventInvoicePayment(supabase, {
                invoiceId: md.event_invoice_id,
                paymentIntentId: pi.id,
                amountCents: pi.amount_received || pi.amount || 0,
                method: 'card_online',
                occurredAt: new Date((pi.created || Math.floor(Date.now() / 1000)) * 1000).toISOString(),
              });
              logStep('Event invoice payment recorded from payment_intent.succeeded', { invoiceId: md.event_invoice_id, piId: pi.id });
            } catch (e) {
              logError(e, 'EVENT_INVOICE_PAYMENT_INTENT_SUCCEEDED');
            }
          }

          // Gift cards & Mother's Day vouchers: activation happens only here (signature-verified).
          try {
            const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
            const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
            const { data: gc } = await supabase.from('gift_cards').select('id').eq('stripe_payment_intent_id', pi.id).eq('status', 'pending').maybeSingle();
            if (gc) {
              const r = await fetch(`${supabaseUrl}/functions/v1/confirm-gift-card-purchase`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${serviceKey}` },
                body: JSON.stringify({ payment_intent_id: pi.id }),
              });
              logStep("Gift card confirm response", { status: r.status });
            }
            const { data: v } = await supabase.from('mothers_day_vouchers').select('id').eq('stripe_payment_intent_id', pi.id).eq('status', 'pending').maybeSingle();
            if (v) {
              const r = await fetch(`${supabaseUrl}/functions/v1/mothers-day-confirm`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${serviceKey}` },
                body: JSON.stringify({ payment_intent_id: pi.id }),
              });
              logStep("Mother's Day voucher confirm response", { status: r.status });
            }
          } catch (e) {
            logError(e, 'GIFT_VOUCHER_PI_SUCCEEDED');
          }

          // Register / admin card charges: record or finalize the manual_charges row
          // (3D Secure completions and late confirmations are only seen here).
          if (md.ledger === 'manual_charges') {
            await finalizeManualChargeFromIntent({ supabase, stripe, paymentIntent: pi, outcome: 'succeeded', log: logStep });
          }

          if (md.type === 'event_ticket') {
            logStep("Event ticket PI succeeded — invoking finalize", { piId: pi.id });
            const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
            const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
            const resp = await fetch(`${supabaseUrl}/functions/v1/finalize-event-ticket-payment`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${serviceKey}`,
              },
              body: JSON.stringify({ payment_intent_id: pi.id }),
            });
            const body = await resp.text();
            logStep("Event ticket finalize response", { status: resp.status, body: body.slice(0, 500) });
          }
        } catch (e: any) {
          logError("payment_intent.succeeded handler error", "PAYMENT_INTENT_SUCCEEDED", { error: e.message });
        }
        break;
      }
      case 'checkout.session.expired': {
        try {
          await finalizeHoldFromSession(supabase, event.data.object, "expired");
        } catch (e) {
          logError(e, "ACCOUNT_CREDIT_RELEASE");
        }
        break;
      }

      case 'checkout.session.completed': {
        try {
          const session = event.data.object as Stripe.Checkout.Session;
          const metadata = session.metadata || {};
          
          logStep("Checkout completed", { sessionId: session.id, type: metadata.type });

          // Storm account credit used on this checkout becomes final once it completes.
          try {
            await finalizeHoldFromSession(supabase, session, "completed");
          } catch (e) {
            logError(e, "ACCOUNT_CREDIT_FINALIZE");
          }

          // Gut Reset purchases are fulfilled here (the success page is read-only for anonymous buyers).
          if (metadata.purchase_id && (metadata.option === '3day' || metadata.option === '5day')) {
            try {
              const resp = await fetch(`${Deno.env.get("SUPABASE_URL") ?? ""}/functions/v1/gut-reset-verify-payment`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""}`,
                },
                body: JSON.stringify({ stripe_session_id: session.id }),
              });
              logStep("Gut Reset fulfillment response", { status: resp.status });
            } catch (e) {
              logError(e, 'GUT_RESET_FULFILL');
            }
          }

          // Body Roller presale: mark paid server-side so it never depends on the buyer's redirect.
          // Bank-transfer checkouts complete as 'unpaid' and settle later via payment_intent.succeeded.
          if (metadata.type === 'body_roller_presale' && metadata.purchase_id) {
            try {
              const piId = typeof session.payment_intent === 'string' ? session.payment_intent : (session.payment_intent as Stripe.PaymentIntent | null)?.id ?? null;
              if (session.payment_status === 'paid') {
                const paidAt = new Date();
                const expires = new Date(paidAt); expires.setMonth(expires.getMonth() + 6);
                await supabase.from('body_roller_presale_purchases').update({
                  status: 'paid', paid_at: paidAt.toISOString(), expires_at: expires.toISOString(),
                  stripe_payment_intent_id: piId,
                }).eq('id', metadata.purchase_id).eq('stripe_session_id', session.id).in('status', ['pending', 'processing']);
                logStep('Body Roller presale marked paid', { purchaseId: metadata.purchase_id });
              } else {
                await supabase.from('body_roller_presale_purchases').update({
                  status: 'processing', stripe_payment_intent_id: piId,
                }).eq('id', metadata.purchase_id).eq('status', 'pending');
                logStep('Body Roller presale processing', { purchaseId: metadata.purchase_id });
              }
            } catch (e) {
              logError(e, 'BODY_ROLLER_PRESALE_PAID');
            }
          }

          if (metadata.event_invoice_id) {
            try {
              const piId = typeof session.payment_intent === 'string' ? session.payment_intent : (session.payment_intent as Stripe.PaymentIntent | null)?.id;
              await handleEventInvoicePayment(supabase, {
                invoiceId: metadata.event_invoice_id,
                paymentIntentId: piId ?? null,
                amountCents: session.amount_total ?? 0,
                method: 'card_online',
              });
              logStep('Event invoice payment recorded from checkout.session.completed', { invoiceId: metadata.event_invoice_id, sessionId: session.id });
            } catch (e) {
              logError(e, 'EVENT_INVOICE_CHECKOUT_COMPLETED');
            }
            return successResponse({ event_invoice_paid: metadata.event_invoice_id });
          }

          if (metadata.type === 'pt_session_payment' && metadata.appointment_id) {
            try {
              await supabase
                .from('pt_appointments')
                .update({
                  payment_status: 'paid',
                  payment_method: 'stripe_link',
                  paid_at: new Date().toISOString(),
                  stripe_payment_intent_id: (session.payment_intent as string) || null,
                })
                .eq('id', metadata.appointment_id);
              logStep("PT session marked paid", { appointmentId: metadata.appointment_id });
            } catch (e) {
              logError(e, "PT_SESSION_PAYMENT");
            }
            return successResponse({ pt_session_paid: metadata.appointment_id });

          }



          if (metadata.type === 'membership_activation') {
            // Handle membership activation
            const memberId = metadata.member_id;
            const userId = metadata.user_id;
            const tier = metadata.tier;
            const gender = metadata.gender;
            const isFoundingMember = metadata.is_founding_member === 'true';
            const startDate = metadata.start_date;

            if (!memberId || !userId) {
              logError("Missing member_id or user_id in metadata", "MEMBERSHIP_ACTIVATION");
              return errorResponse(new Error("Missing required metadata: member_id or user_id"), "MEMBERSHIP_ACTIVATION");
            }

            // Get subscription ID from session
            const subscriptionId = session.subscription as string;
            const annualFeeSkipped = metadata.annual_fee_skipped === 'true';
            const annualFeePriceId = metadata.annual_fee_price_id;
            
            // Update member record with Stripe info and activate
            try {
              const { error: updateError } = await supabase
                .from('members')
                .update({
                  status: 'active',
                  stripe_customer_id: session.customer as string,
                  stripe_subscription_id: subscriptionId,
                  billing_type: isFoundingMember ? 'annual' : 'monthly',
                  is_founding_member: isFoundingMember,
                  gender: gender,
                  activated_at: new Date().toISOString(),
                  membership_start_date: startDate,
                  annual_fee_paid_at: annualFeeSkipped ? null : new Date().toISOString(), // Set initial payment date
                })
                .eq('id', memberId);

              if (updateError) {
                logError(updateError, "MEMBERSHIP_ACTIVATION");
                // Continue anyway - we'll try to create credits but log the error
              } else {
                logStep("Member activated", { memberId, tier, isFoundingMember });
              }
            } catch (dbError) {
              logError(dbError, "MEMBERSHIP_ACTIVATION");
            }

            // Create initial credits based on tier (handle partial failures)
            try {
              const credits = TIER_CREDITS[tier] || TIER_CREDITS.silver;
              const cycleStart = new Date(startDate || new Date());
              const cycleEnd = new Date(cycleStart);
              cycleEnd.setMonth(cycleEnd.getMonth() + 1);
              cycleEnd.setDate(cycleEnd.getDate() - 1); // End day before next billing
              const expiresAt = new Date(cycleEnd);
              expiresAt.setHours(23, 59, 59, 999);

              const creditTypes = ['class', 'red_light', 'dry_cryo'] as const;
              for (const creditType of creditTypes) {
                try {
                  const creditAmount = credits[creditType];
                  if (creditAmount > 0) {
                    const { error: creditError } = await supabase
                      .from('member_credits')
                      .insert({
                        member_id: memberId,
                        user_id: userId,
                        credit_type: creditType,
                        credits_total: creditAmount,
                        credits_remaining: creditAmount,
                        cycle_start: cycleStart.toISOString().split('T')[0],
                        cycle_end: cycleEnd.toISOString().split('T')[0],
                        expires_at: expiresAt.toISOString(),
                      });

                    if (creditError) {
                      logError(creditError, `CREDIT_CREATION_${creditType}`);
                    } else {
                      logStep(`Created ${creditType} credits`, { amount: creditAmount });
                    }
                  }
                } catch (creditError) {
                  logError(creditError, `CREDIT_CREATION_${creditType}`);
                  // Continue with other credit types
                }
              }
            } catch (creditError) {
              logError(creditError, "CREDIT_CREATION");
            }

            // Create annual fee subscription (separate recurring subscription) if not skipped
            if (!annualFeeSkipped && annualFeePriceId) {
              try {
                logStep("Creating annual fee subscription", { memberId, annualFeePriceId });
                
                // Get the subscription to use its default payment method
                const membershipSubscription = await stripe.subscriptions.retrieve(subscriptionId);
                const defaultPaymentMethodId = membershipSubscription.default_payment_method as string | null;
                
                if (!defaultPaymentMethodId) {
                  logError("No default payment method on membership subscription", "ANNUAL_FEE_SUBSCRIPTION");
                  // Continue - annual fee subscription creation will fail, but member is activated
                } else {
                  // Calculate annual fee billing anchor (1 year from start date)
                  const startDateObj = new Date(startDate);
                  const annualFeeAnchor = Math.floor(startDateObj.getTime() / 1000);
                  
                  // Create annual fee subscription (yearly recurring) with processing fee
                  const annualFeeWebhookItems = await addRecurringProcessingFeeItems(stripe, [{ price: annualFeePriceId }]);
                  const annualFeeSubscription = await stripe.subscriptions.create({
                    customer: session.customer as string,
                    items: annualFeeWebhookItems,
                    default_payment_method: defaultPaymentMethodId,
                    billing_cycle_anchor: annualFeeAnchor,
                    proration_behavior: 'none',
                    metadata: {
                      member_id: memberId,
                      user_id: userId,
                      type: 'annual_fee',
                    },
                  });

                  // Update member record with annual fee subscription ID
                  const { error: annualFeeUpdateError } = await supabase
                    .from('members')
                    .update({
                      annual_fee_subscription_id: annualFeeSubscription.id,
                    })
                    .eq('id', memberId);

                  if (annualFeeUpdateError) {
                    logError(annualFeeUpdateError, "ANNUAL_FEE_SUBSCRIPTION_UPDATE");
                  } else {
                    logStep("Annual fee subscription created", { 
                      memberId, 
                      annualFeeSubscriptionId: annualFeeSubscription.id 
                    });
                  }
                }
              } catch (annualFeeError) {
                logError(annualFeeError, "ANNUAL_FEE_SUBSCRIPTION_CREATION");
                // Don't fail the webhook - member is already activated
                // Annual fee subscription creation can be retried manually if needed
              }
            } else {
              logStep("Skipping annual fee subscription", { 
                memberId, 
                skipped: annualFeeSkipped, 
                hasPriceId: !!annualFeePriceId 
              });
            }

          } else if (metadata.type === 'class_pass') {
            // Handle class pass purchase
            const userId = metadata.user_id;
            const category = metadata.category;
            const passType = metadata.pass_type;
            const isMember = metadata.is_member === 'true';

            if (!userId || !category || !passType) {
              logError("Missing required metadata for class_pass", "CLASS_PASS");
              return errorResponse(new Error("Missing required metadata: user_id, category, or pass_type"), "CLASS_PASS");
            }

            // Map old category names to new ones for backward compatibility
            // Now mapping to pilates_cycling for broader class matching
            let mappedCategory = category;
            if (category === 'pilatesCycling') mappedCategory = 'pilates_cycling';
            if (category === 'otherClasses') mappedCategory = 'aerobics';

            const configKey = `${passType}_${category}`;
            const altConfigKey = `${passType}_${mappedCategory}`;
            let config = CLASS_PASS_CONFIG[configKey] || CLASS_PASS_CONFIG[altConfigKey];

            if (!config) {
              // Try to infer from category if exact match not found
              const defaultConfig = {
                'pilates_cycling': { category: 'pilates_cycling', classes: passType === 'tenPack' ? 10 : 1, validityDays: passType === 'tenPack' ? 60 : 7 },
                'reformer': { category: 'pilates_cycling', classes: passType === 'tenPack' ? 10 : 1, validityDays: passType === 'tenPack' ? 60 : 7 },
                'cycling': { category: 'pilates_cycling', classes: passType === 'tenPack' ? 10 : 1, validityDays: passType === 'tenPack' ? 60 : 7 },
                'aerobics': { category: 'aerobics', classes: passType === 'tenPack' ? 10 : 1, validityDays: passType === 'tenPack' ? 60 : 7 },
              };
              config = defaultConfig[mappedCategory as keyof typeof defaultConfig] || defaultConfig.aerobics;
            }

            // Admin-managed pricing tier (supports custom packs like 5-pack) —
            // the DB row is the source of truth for how many classes are granted.
            let passTypeLabel = passType === 'tenPack' || passType === '10_pack' ? '10-pack' : 'single';
            if (metadata.pricing_id) {
              try {
                const { data: tier } = await supabase
                  .from('class_pricing')
                  .select('category, pass_type, classes_included')
                  .eq('id', metadata.pricing_id)
                  .maybeSingle();
                if (tier) {
                  const classes = Number(tier.classes_included) || config.classes;
                  config = {
                    category: tier.category,
                    classes,
                    validityDays: classes > 1 ? 60 : 7,
                  };
                  passTypeLabel = tier.pass_type === '10_pack'
                    ? '10-pack'
                    : tier.pass_type === 'single'
                      ? 'single'
                      : tier.pass_type;
                }
              } catch (e) {
                logStep("class_pricing tier lookup failed (using defaults)", { error: (e as any)?.message });
              }
            }

            // Get member ID if user is a member
            let memberId: string | null = null;
            if (isMember) {
              try {
                const { data: memberData } = await supabase
                  .from('members')
                  .select('id')
                  .eq('user_id', userId)
                  .eq('status', 'active')
                  .maybeSingle();
                
                memberId = memberData?.id || null;
              } catch (memberError) {
                logError(memberError, "CLASS_PASS_MEMBER_LOOKUP");
                // Continue without member ID
              }
            }

            // Calculate expiry date
            const expiresAt = new Date();
            expiresAt.setDate(expiresAt.getDate() + config.validityDays);

            // Create class pass record (idempotent on stripe_payment_intent_id)
            const sessionPiId = typeof session.payment_intent === 'string'
              ? session.payment_intent
              : (session.payment_intent as any)?.id || (session.payment_status === 'no_payment_required' ? session.id : null);
            try {
              const { error: passError } = await supabase
                .from('class_passes')
                .insert({
                  user_id: userId,
                  member_id: memberId,
                  category: config.category,
                  pass_type: passTypeLabel,
                  classes_total: config.classes,
                  classes_remaining: config.classes,
                  price_paid: session.amount_total ? session.amount_total / 100 : 0,
                  is_member_price: isMember,
                  expires_at: expiresAt.toISOString(),
                  status: 'active',
                  stripe_payment_intent_id: sessionPiId,
                });

              if (passError) {
                // Duplicate (race with reconciler / re-delivery): treat as success
                if ((passError as any).code === '23505') {
                  logStep("Class pass already exists for PI, skipping", { sessionPiId });
                } else {
                  logError(passError, "CLASS_PASS_CREATION");
                  return errorResponse(passError, "CLASS_PASS_CREATION");
                }
              } else {
                logStep("Class pass created", { userId, category, passType, classes: config.classes, sessionPiId });
              }

              // Mark pending checkout as completed
              try {
                await supabase
                  .from('pending_class_pass_checkouts')
                  .update({ status: 'completed', completed_at: new Date().toISOString() })
                  .eq('stripe_session_id', session.id);
              } catch (_) { /* non-fatal */ }

              // Fire confirmation email (idempotent — confirm function also calls)
              try {
                const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
                const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
                const { data: latestPass } = await supabase
                  .from('class_passes')
                  .select('id')
                  .eq('user_id', userId)
                  .order('created_at', { ascending: false })
                  .limit(1)
                  .maybeSingle();
                if (latestPass) {
                  await fetch(`${supabaseUrl}/functions/v1/send-class-pass-confirmation`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${serviceKey}` },
                    body: JSON.stringify({ pass_id: latestPass.id, session_id: session.id }),
                  });
                }
              } catch (_) { /* non-fatal */ }
            } catch (passError) {
              logError(passError, "CLASS_PASS_CREATION");
              return errorResponse(passError, "CLASS_PASS_CREATION");
            }

          } else if (metadata.type === 'seasonal_class_pack') {
            // The Seasonal Edit class package: credits + (Club Experience) one day pass.
            // Idempotent on the payment intent; the day pass is only issued once per pass.
            const userId = metadata.user_id;
            const offerKey = metadata.offer_key;
            // Fully covered by Storm credit → no payment intent; the session id is the unique key.
            const piId = (typeof session.payment_intent === 'string' ? session.payment_intent : (session.payment_intent as any)?.id) || (session.payment_status === 'no_payment_required' ? session.id : null);
            if (!userId || !offerKey || !piId) {
              return errorResponse(new Error("Missing seasonal_class_pack metadata"), "SEASONAL_CLASS_PACK");
            }
            const { data: offer } = await supabase.from('seasonal_class_offers').select('*').eq('key', offerKey).maybeSingle();
            if (!offer) return errorResponse(new Error(`Unknown seasonal offer ${offerKey}`), "SEASONAL_CLASS_PACK");
            let { data: pass } = await supabase.from('class_passes').select('id, day_pass_id, expires_at').eq('stripe_payment_intent_id', piId).maybeSingle();
            if (!pass) {
              const expiresAt = new Date();
              expiresAt.setUTCDate(expiresAt.getUTCDate() + offer.expiry_days);
              const { data: created, error: insErr } = await supabase.from('class_passes').insert({
                user_id: userId,
                category: 'pilates_cycling',
                pass_type: offer.name,
                classes_total: offer.classes,
                classes_remaining: offer.classes,
                price_paid: offer.price_cents / 100,
                is_member_price: false,
                expires_at: expiresAt.toISOString(),
                status: 'active',
                stripe_payment_intent_id: piId,
                seasonal_offer_key: offerKey,
                promo_code: 'seasonal_edit',
              }).select('id, day_pass_id, expires_at').single();
              if (insErr && (insErr as any).code !== '23505') return errorResponse(insErr, "SEASONAL_CLASS_PACK");
              pass = created ?? (await supabase.from('class_passes').select('id, day_pass_id, expires_at').eq('stripe_payment_intent_id', piId).maybeSingle()).data;
            }
            if (pass && offer.includes_day_pass && !pass.day_pass_id) {
              const { data: prof } = await supabase.from('profiles').select('first_name, last_name, email, phone').eq('id', userId).maybeSingle();
              const { data: gp, error: gpErr } = await supabase.from('guest_passes').insert({
                user_id: userId,
                guest_name: [prof?.first_name, prof?.last_name].filter(Boolean).join(' ') || prof?.email || 'Guest',
                guest_email: prof?.email ?? null,
                phone_number: (prof as any)?.phone ?? null,
                price_paid: 0,
                status: 'active',
                expires_at: pass.expires_at,
                payment_method: 'seasonal_edit',
                admin_notes: 'Complimentary club day pass — The Club Experience (The Seasonal Edit). Standard guest day-pass access only; no spa or separately priced recovery services. One redemption, non-transferable.',
              }).select('id').single();
              if (gpErr) return errorResponse(gpErr, "SEASONAL_DAY_PASS");
              // Only link if still empty, so a racing delivery can't attach a second pass.
              const { data: linked } = await supabase.from('class_passes').update({ day_pass_id: gp.id }).eq('id', pass.id).is('day_pass_id', null).select('id');
              if (!linked?.length) await supabase.from('guest_passes').delete().eq('id', gp.id);
            }
            // Member Movement Edit: one guest-only class credit (unique per pass) and an expiring café credit (unique per payment).
            if (pass && (offer.guest_class_credits ?? 0) > 0) {
              const { error: gErr } = await supabase.from('seasonal_guest_class_credits').insert({ pass_id: pass.id, user_id: userId, expires_at: pass.expires_at });
              if (gErr && (gErr as any).code !== '23505') return errorResponse(gErr, "SEASONAL_GUEST_CREDIT");
            }
            if (pass && (offer.cafe_credit_cents ?? 0) > 0) {
              const { data: mem } = await supabase.from('members').select('id').eq('user_id', userId).neq('status', 'cancelled').order('created_at', { ascending: false }).limit(1).maybeSingle();
              if (!mem) {
                logError(new Error(`No member record for café credit, user ${userId}`), "SEASONAL_CAFE_CREDIT");
              } else {
                const { error: cErr } = await supabase.from('cafe_credit_ledger').insert({
                  member_id: mem.id, kind: 'seasonal_grant', amount_cents: offer.cafe_credit_cents,
                  stripe_payment_intent_id: piId, expires_at: pass.expires_at,
                  reason: `${offer.name} (The Seasonal Edit) — café credit, expires with package`,
                });
                if (cErr && (cErr as any).code !== '23505') return errorResponse(cErr, "SEASONAL_CAFE_CREDIT");
              }
            }
            try {
              await supabase.from('pending_class_pass_checkouts')
                .update({ status: 'completed', completed_at: new Date().toISOString() })
                .eq('stripe_session_id', session.id);
            } catch (_) { /* non-fatal */ }
          } else if (metadata.type === 'fundraiser_class_booking') {
            const userId = metadata.user_id;
            const classSessionId = metadata.class_session_id;
            const amountCents = parseInt(metadata.amount_cents || '4000', 10);

            if (!userId || !classSessionId) {
              logError("Missing user_id or class_session_id in fundraiser_class_booking metadata", "FUNDRAISER_CLASS_BOOKING");
              return errorResponse(new Error("Missing required metadata"), "FUNDRAISER_CLASS_BOOKING");
            }

            try {
              const { data: rpcResult, error: rpcErr } = await supabase.rpc('create_fundraiser_class_booking', {
                _session_id: classSessionId,
                _user_id: userId,
                _amount_cents: amountCents,
              });

              if (rpcErr) {
                logError(rpcErr, "FUNDRAISER_CLASS_BOOKING_RPC");
                return errorResponse(rpcErr, "FUNDRAISER_CLASS_BOOKING_RPC");
              }

              const result = rpcResult as { success: boolean; error?: string; booking_id?: string; already_existed?: boolean };
              if (!result?.success) {
                logError(new Error(result?.error || "Fundraiser booking RPC failed"), "FUNDRAISER_CLASS_BOOKING_RPC");
              } else {
                logStep("Fundraiser class booking recorded", {
                  userId, classSessionId, amountCents,
                  bookingId: result.booking_id, alreadyExisted: !!result.already_existed,
                });
              }
            } catch (fundErr) {
              logError(fundErr, "FUNDRAISER_CLASS_BOOKING");
              return errorResponse(fundErr, "FUNDRAISER_CLASS_BOOKING");
            }

          } else if (metadata.type === 'kids_care_pass') {
            // Handle Kids Care Pass purchase (one-time; older passes were subscriptions)
            const userId = metadata.user_id;
            const memberId = metadata.member_id;

            if (!userId) {
              logError("Missing user_id in kids_care_pass metadata", "KIDS_CARE_PASS");
              return errorResponse(new Error("Missing user_id"), "KIDS_CARE_PASS");
            }

            // One-time Kids Care purchases paid by bank transfer finish later; the
            // class-pass-reconcile job issues the pass once the payment succeeds.
            const kcAwaitingPayment = session.mode === 'payment' && session.payment_status !== 'paid';
            if (kcAwaitingPayment) {
              logStep("Kids Care pass waiting for payment to settle", { sessionId: session.id, paymentStatus: session.payment_status });
            }

            if (!kcAwaitingPayment) try {
              // Calculate expiry: 30 days from now
              const expiresAt = new Date();
              expiresAt.setDate(expiresAt.getDate() + 30);

              // Create a kids_care pass in class_passes (idempotent on stripe_payment_intent_id)
              const kcPiId = typeof session.payment_intent === 'string'
                ? session.payment_intent
                : (session.payment_intent as any)?.id || null;
              const { error: passError } = await supabase
                .from('class_passes')
                .insert({
                  user_id: userId,
                  member_id: memberId || null,
                  category: 'other',
                  pass_type: 'kids_care',
                  classes_total: 16,
                  classes_remaining: 16,
                  price_paid: session.amount_total ? session.amount_total / 100 : 75,
                  is_member_price: true,
                  expires_at: expiresAt.toISOString(),
                  status: 'active',
                  stripe_payment_intent_id: kcPiId,
                });

              if (passError) {
                if ((passError as any).code === '23505') {
                  logStep("Kids Care pass already exists for PI, skipping", { kcPiId });
                } else {
                  logError(passError, "KIDS_CARE_PASS_CREATION");
                  return errorResponse(passError, "KIDS_CARE_PASS_CREATION");
                }
              }

              // Mark service form as completed if not already
              if (userId) {
                try {
                  await supabase
                    .from('profiles')
                    .update({ kids_care_service_form_completed: true })
                    .eq('user_id', userId);
                } catch (profileErr) {
                  logStep("Warning: Could not update profile kids_care flag", { error: String(profileErr) });
                }
              }

              logStep("Kids Care Pass created", { userId, memberId, expiresAt: expiresAt.toISOString() });
            } catch (passError) {
              logError(passError, "KIDS_CARE_PASS_CREATION");
              return errorResponse(passError, "KIDS_CARE_PASS_CREATION");
            }

          } else if (metadata.type === 'guest_pass') {
            // Handle guest pass purchase
            const userId = metadata.user_id; // Admin user who sold the pass
            const guestName = metadata.guest_name;
            const guestEmail = metadata.guest_email || null;
            const passQuantity = Math.max(1, parseInt(metadata.quantity || '1') || 1);

            if (!userId || !guestName) {
              logError("Missing required metadata for guest_pass", "GUEST_PASS");
              return errorResponse(new Error("Missing required metadata: user_id or guest_name"), "GUEST_PASS");
            }

            // Use custom expiration if provided, otherwise default to 1 day
            let expiresAt: Date;
            if (metadata.expires_at) {
              expiresAt = new Date(metadata.expires_at);
            } else {
              expiresAt = new Date();
              expiresAt.setDate(expiresAt.getDate() + 1);
            }

            // Calculate per-pass price
            const customPriceMeta = metadata.custom_price;
            const perPassPrice = customPriceMeta ? parseFloat(customPriceMeta) : (session.amount_total ? session.amount_total / 100 / passQuantity : 60.00);

            // Create guest pass records (one per quantity)
            try {
              const passRecords = [];
              for (let i = 0; i < passQuantity; i++) {
                passRecords.push({
                  guest_name: guestName,
                  guest_email: guestEmail,
                  guest_gender: metadata.guest_gender || null,
                  phone_number: metadata.phone_number || null,
                  valid_date: metadata.valid_date || null,
                  member_referral: metadata.member_referral || null,
                  user_id: userId,
                  price_paid: perPassPrice,
                  status: 'active',
                  expires_at: expiresAt.toISOString(),
                  stripe_payment_id: session.payment_intent as string,
                  sold_by: userId,
                });
              }

              const { error: passError } = await supabase
                .from('guest_passes')
                .insert(passRecords);

              if (passError) {
                logError(passError, "GUEST_PASS_CREATION");
                return errorResponse(passError, "GUEST_PASS_CREATION");
              }

              logStep("Guest pass(es) created", { userId, guestName, quantity: passQuantity, expiresAt: expiresAt.toISOString() });
            } catch (passError) {
              logError(passError, "GUEST_PASS_CREATION");
              return errorResponse(passError, "GUEST_PASS_CREATION");
            }

          } else if (metadata.type === 'guest_pass_experience') {
            // Handle enhanced guest pass experience purchase
            const userId = metadata.user_id;
            const guestName = metadata.guest_name;
            const guestEmail = metadata.guest_email || null;
            const phoneNumber = metadata.phone_number || null;
            const validDate = metadata.valid_date;
            const memberReferral = metadata.member_referral || null;
            const visitInterests = metadata.visit_interests ? JSON.parse(metadata.visit_interests) : [];
            const visitNotes = metadata.visit_notes || null;
            const addOns = metadata.add_ons ? JSON.parse(metadata.add_ons) : [];

            if (!userId || !guestName || !validDate) {
              logError("Missing required metadata for guest_pass_experience", "GUEST_PASS_EXPERIENCE");
              return errorResponse(new Error("Missing required metadata: user_id, guest_name, or valid_date"), "GUEST_PASS_EXPERIENCE");
            }

            // Calculate expiration: 11:59 PM on valid_date
            const validDateObj = new Date(validDate + 'T23:59:59');
            
            try {
              // Create guest pass record with all personalization data
              const { error: passError } = await supabase
                .from('guest_passes')
                .insert({
                  guest_name: guestName,
                  guest_email: guestEmail,
                  guest_gender: metadata.guest_gender || null,
                  phone_number: phoneNumber,
                  user_id: userId,
                  valid_date: validDate,
                  member_referral: memberReferral,
                  visit_interests: visitInterests,
                  visit_notes: visitNotes,
                  add_ons: addOns,
                  price_paid: session.amount_total ? session.amount_total / 100 : 60.00,
                  status: 'active',
                  expires_at: validDateObj.toISOString(),
                  stripe_payment_id: session.payment_intent as string,
                  stripe_customer_id: session.customer as string,
                });

              if (passError) {
                logError(passError, "GUEST_PASS_EXPERIENCE_CREATION");
                return errorResponse(passError, "GUEST_PASS_EXPERIENCE_CREATION");
              }

              logStep("Guest pass experience created", { 
                userId, 
                guestName, 
                validDate,
                expiresAt: validDateObj.toISOString(),
                addOnsCount: addOns.length,
              });

              // Send confirmation email to guest if email provided
              if (guestEmail) {
                try {
                  const amountPaid = session.amount_total ? (session.amount_total / 100).toFixed(2) : '60.00';
                  const formattedDate = new Date(validDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
                  await supabase.functions.invoke('send-email', {
                    body: {
                      type: 'guest_pass_purchase_confirmation',
                      to: guestEmail,
                      data: {
                        name: guestName,
                        visitDate: formattedDate,
                        amountPaid,
                      },
                    },
                  });
                  logStep("Guest pass experience confirmation email sent", { guestEmail });
                } catch (emailError) {
                  logError(emailError, "GUEST_PASS_EXPERIENCE_CONFIRMATION_EMAIL");
                  // Don't fail the webhook if email fails
                }
              }

              // Create class passes if class add-ons were purchased
              const classAddons = addOns.filter((addon: { id: string }) => 
                addon.id === 'class_pilates_cycling' || addon.id === 'class_other'
              );

              for (const classAddon of classAddons) {
                try {
                  const category = classAddon.id === 'class_pilates_cycling' ? 'pilates_cycling' : 'aerobics';
                  const expiresAt = new Date(validDateObj);
                  expiresAt.setDate(expiresAt.getDate() + 7); // 7 day validity for class pass

                  const { error: classPassError } = await supabase
                    .from('class_passes')
                    .insert({
                      user_id: userId,
                      category: category,
                      pass_type: 'single',
                      classes_total: 1,
                      classes_remaining: 1,
                      price_paid: classAddon.price || 0,
                      is_member_price: false,
                      expires_at: expiresAt.toISOString(),
                      status: 'active',
                    });

                  if (classPassError) {
                    logError(classPassError, `CLASS_PASS_CREATION_${classAddon.id}`);
                  } else {
                    logStep(`Class pass created for guest`, { category, userId });
                  }
                } catch (classErr) {
                  logError(classErr, `CLASS_PASS_CREATION_${classAddon.id}`);
                }
              }

            } catch (passError) {
              logError(passError, "GUEST_PASS_EXPERIENCE_CREATION");
              return errorResponse(passError, "GUEST_PASS_EXPERIENCE_CREATION");
            }

          } else if (metadata.type === 'freeze_fee') {
            // Handle freeze fee payment
            const freezeId = metadata.freeze_id;

            if (!freezeId) {
              logError("Missing freeze_id in metadata", "FREEZE_FEE");
              return errorResponse(new Error("Missing freeze_id in metadata"), "FREEZE_FEE");
            }

            try {
              // Record payment only. A future freeze must stay approved until
              // freeze-billing activates it on its Detroit-local start date.
              const { data: freezeData, error: fetchError } = await supabase
                .from('member_freezes')
                .select('member_id, actual_start_date, requested_start_date')
                .eq('id', freezeId)
                .single();

              if (fetchError || !freezeData) {
                logError(fetchError || new Error("Freeze not found"), "FREEZE_FEE_FETCH");
                return errorResponse(fetchError || new Error("Freeze not found"), "FREEZE_FEE_FETCH");
              }

              // Payment never activates the freeze by itself. The authoritative
              // activation sweep pauses dues and changes member status together.
              const { error: freezeUpdateError } = await supabase
                .from('member_freezes')
                .update({
                  fee_paid: true,
                  stripe_payment_intent_id: session.payment_intent as string,
                  status: 'approved',
                  updated_at: new Date().toISOString(),
                })
                .eq('id', freezeId);

              if (freezeUpdateError) {
                logError(freezeUpdateError, "FREEZE_FEE_UPDATE");
                return errorResponse(freezeUpdateError, "FREEZE_FEE_UPDATE");
              }

              logStep("Freeze fee payment recorded; activation remains date-driven", {
                freezeId,
                memberId: freezeData.member_id,
                startDate: freezeData.actual_start_date ?? freezeData.requested_start_date,
              });
            } catch (freezeError) {
              logError(freezeError, "FREEZE_FEE");
              return errorResponse(freezeError, "FREEZE_FEE");
            }

          } else if (metadata.type === 'annual_fee_payment' || metadata.type === 'annual_fee_subscription') {
            // Handle annual fee payment (both one-time legacy and subscription)
            const memberId = metadata.member_id;
            const userId = metadata.user_id;

            if (!memberId) {
              logError("Missing member_id in annual fee metadata", "ANNUAL_FEE");
              return errorResponse(new Error("Missing member_id in annual fee metadata"), "ANNUAL_FEE");
            }

            try {
              // Build update object
              const updateData: Record<string, any> = {
                annual_fee_paid_at: new Date().toISOString(),
                updated_at: new Date().toISOString(),
              };

              // If this is a subscription checkout, store the subscription ID
              if (session.subscription) {
                updateData.annual_fee_subscription_id = session.subscription as string;
                logStep("Storing annual fee subscription ID", { subscriptionId: session.subscription });
              }

              // Update member record with annual fee payment date and subscription ID
              const { error: updateError } = await supabase
                .from('members')
                .update(updateData)
                .eq('id', memberId);

              if (updateError) {
                logError(updateError, "ANNUAL_FEE_UPDATE");
                return errorResponse(updateError, "ANNUAL_FEE_UPDATE");
              }

              logStep("Annual fee payment processed", { 
                memberId, 
                userId, 
                subscriptionId: session.subscription || 'one-time' 
              });
            } catch (annualFeeError) {
              logError(annualFeeError, "ANNUAL_FEE");
              return errorResponse(annualFeeError, "ANNUAL_FEE");
            }
          } else if (metadata.type === 'membership_dues') {
            // Handle self-service dues subscription checkout
            const memberId = metadata.member_id;
            const userId = metadata.user_id;
            const tier = metadata.tier;
            const billingType = metadata.billing_type;

            if (!memberId) {
              logError("Missing member_id in membership_dues metadata", "MEMBERSHIP_DUES");
              return errorResponse(new Error("Missing member_id in metadata"), "MEMBERSHIP_DUES");
            }

            // Get subscription ID from session
            const subscriptionId = session.subscription as string;

            if (!subscriptionId) {
              logError("No subscription ID in membership_dues session", "MEMBERSHIP_DUES");
              return errorResponse(new Error("No subscription ID in session"), "MEMBERSHIP_DUES");
            }

            try {
              // Update member record with subscription ID
              const updateData: Record<string, any> = {
                stripe_subscription_id: subscriptionId,
                stripe_customer_id: session.customer as string,
                updated_at: new Date().toISOString(),
              };

              // If billing_type was set, update it
              if (billingType) {
                updateData.billing_type = billingType;
              }

              const { error: updateError } = await supabase
                .from('members')
                .update(updateData)
                .eq('id', memberId);

              if (updateError) {
                logError(updateError, "MEMBERSHIP_DUES_UPDATE");
                return errorResponse(updateError, "MEMBERSHIP_DUES_UPDATE");
              }

              logStep("Membership dues subscription linked", { 
                memberId, 
                subscriptionId,
                tier,
                billingType
              });

              // Try to update card metadata from the subscription's default payment method
              try {
                const duesSubscription = await stripe.subscriptions.retrieve(subscriptionId);
                const defaultPMId = duesSubscription.default_payment_method as string | null;
                
                if (defaultPMId) {
                  const pm = await stripe.paymentMethods.retrieve(defaultPMId);
                  if (pm.card) {
                    await supabase
                      .from('members')
                      .update({
                        card_brand: pm.card.brand,
                        card_last4: pm.card.last4,
                        card_exp_month: pm.card.exp_month,
                        card_exp_year: pm.card.exp_year,
                      })
                      .eq('id', memberId);
                    logStep("Card metadata synced for dues", { last4: pm.card.last4 });
                  }
                }
              } catch (cardError) {
                logError(cardError, "MEMBERSHIP_DUES_CARD_SYNC");
                // Don't fail the webhook for card sync issues
              }

            } catch (duesError) {
              logError(duesError, "MEMBERSHIP_DUES");
              return errorResponse(duesError, "MEMBERSHIP_DUES");
            }
          } else if (metadata.type === 'annual_fee_payment_link') {
            // Handle admin-generated annual fee payment link
            const applicationId = metadata.application_id;
            
            if (!applicationId) {
              logError("Missing application_id in annual fee payment link metadata", "ANNUAL_FEE_LINK");
              return errorResponse(new Error("Missing application_id"), "ANNUAL_FEE_LINK");
            }

            try {
              // Update application with paid status and customer ID
              const { error: updateError } = await supabase
                .from('membership_applications')
                .update({
                  annual_fee_status: 'paid',
                  stripe_customer_id: session.customer as string,
                })
                .eq('id', applicationId);

              if (updateError) {
                logError(updateError, "ANNUAL_FEE_LINK_UPDATE");
                return errorResponse(updateError, "ANNUAL_FEE_LINK_UPDATE");
              }

              // Sync card details to application from subscription or payment
              try {
                let paymentMethodId: string | null = null;
                
                // For subscription mode, get payment method from subscription
                if (session.subscription) {
                  const subscription = await stripe.subscriptions.retrieve(
                    session.subscription as string
                  );
                  paymentMethodId = subscription.default_payment_method as string;
                  
                  // Also update application with subscription ID for tracking
                  await supabase
                    .from('membership_applications')
                    .update({
                      annual_fee_subscription_id: subscription.id,
                    })
                    .eq('id', applicationId);
                  logStep("Annual fee subscription ID saved", { subscriptionId: subscription.id });
                } else if (session.payment_intent) {
                  // Fallback for one-time payment mode
                  const paymentIntent = await stripe.paymentIntents.retrieve(
                    session.payment_intent as string
                  );
                  paymentMethodId = paymentIntent.payment_method as string;
                }
                
                if (paymentMethodId) {
                  const pm = await stripe.paymentMethods.retrieve(paymentMethodId);
                  if (pm.card) {
                    await supabase
                      .from('membership_applications')
                      .update({
                        card_brand: pm.card.brand,
                        card_last4: pm.card.last4,
                        card_exp_month: pm.card.exp_month,
                        card_exp_year: pm.card.exp_year,
                      })
                      .eq('id', applicationId);
                    logStep("Card details synced to application", { last4: pm.card.last4 });
                  }
                }
              } catch (cardError) {
                logError(cardError, "ANNUAL_FEE_LINK_CARD_SYNC");
                // Don't fail webhook for card sync issues
              }

              // CRITICAL: Sync annual fee payment to member table if member exists
              // This ensures Application Portal and Member Portal stay in sync
              try {
                // Get application email to find member record
                const { data: appForSync } = await supabase
                  .from('membership_applications')
                  .select('email')
                  .eq('id', applicationId)
                  .single();

                if (appForSync?.email) {
                  const { data: memberForSync } = await supabase
                    .from('members')
                    .select('id')
                    .ilike('email', appForSync.email)
                    .maybeSingle();

                  if (memberForSync) {
                    const { error: memberSyncError } = await supabase
                      .from('members')
                      .update({
                        annual_fee_paid_at: new Date().toISOString(),
                        stripe_customer_id: session.customer as string,
                      })
                      .eq('id', memberForSync.id);

                    if (memberSyncError) {
                      logError(memberSyncError, "ANNUAL_FEE_MEMBER_SYNC");
                    } else {
                      logStep("Synced annual fee to member record", { 
                        memberId: memberForSync.id, 
                        applicationId,
                        customerId: session.customer 
                      });
                    }
                  } else {
                    logStep("No member record found for application email - will sync on member creation", {
                      email: appForSync.email,
                      applicationId,
                    });
                  }
                }
              } catch (memberSyncError) {
                logError(memberSyncError, "ANNUAL_FEE_MEMBER_SYNC");
                // Don't fail webhook for member sync issues
              }

              logStep("Annual fee payment link processed", { applicationId, customerId: session.customer });
            } catch (annualFeeLinkError) {
              logError(annualFeeLinkError, "ANNUAL_FEE_LINK");
              return errorResponse(annualFeeLinkError, "ANNUAL_FEE_LINK");
            }
          } else if (metadata.type === 'wellness_credit_purchase') {
            // Handle wellness credit pack purchase for non-members
            const wcUserId = metadata.user_id;
            const wcCreditType = metadata.credit_type;
            const wcQuantity = parseInt(metadata.quantity || '0');

            logStep("Processing wellness credit purchase", { userId: wcUserId, creditType: wcCreditType, quantity: wcQuantity });

            if (!wcUserId || !wcCreditType || wcQuantity <= 0) {
              logStep("Invalid wellness credit purchase metadata", { metadata });
            } else {
              try {
                const now = new Date();
                const expiresAt = new Date(now.getFullYear(), now.getMonth() + 3, now.getDate()); // 90 day validity
                const cycleStart = now.toISOString().split('T')[0];
                const cycleEnd = expiresAt.toISOString().split('T')[0];

                const { error: creditInsertError } = await supabase
                  .from('member_credits')
                  .insert({
                    user_id: wcUserId,
                    member_id: null,
                    credit_type: wcCreditType,
                    credits_total: wcQuantity,
                    credits_remaining: wcQuantity,
                    cycle_start: cycleStart,
                    cycle_end: cycleEnd,
                    expires_at: expiresAt.toISOString(),
                  });

                if (creditInsertError) {
                  logError(creditInsertError, "WELLNESS_CREDIT_INSERT");
                } else {
                  logStep("Wellness credits provisioned successfully", { userId: wcUserId, creditType: wcCreditType, quantity: wcQuantity });

                  // Sync Stripe customer ID to non_member_profiles
                  if (session.customer) {
                    await supabase.from('non_member_profiles').update({
                      stripe_customer_id: session.customer as string,
                    }).eq('user_id', wcUserId);
                  }

                  // Sync name from Stripe session if available
                  const customerName = session.customer_details?.name;
                  if (customerName) {
                    const nameParts = customerName.split(' ');
                    const firstName = nameParts[0] || null;
                    const lastName = nameParts.slice(1).join(' ') || null;
                    await supabase.from('non_member_profiles').update({
                      first_name: firstName,
                      last_name: lastName,
                    }).eq('user_id', wcUserId).is('first_name', null);
                  }
                }
              } catch (wcError) {
                logError(wcError, "WELLNESS_CREDIT_PURCHASE");
              }
            }
          } else if (metadata.type === 'event_ticket') {
            const sessionPaymentIntentId = typeof session.payment_intent === 'string' ? session.payment_intent : null;
            const ticketIds = (metadata.ticket_ids || '').split(',').map((id: string) => id.trim()).filter(Boolean);

            if (ticketIds.length > 0) {
              await supabase
                .from('event_tickets')
                .update({ stripe_payment_intent_id: sessionPaymentIntentId })
                .in('id', ticketIds);
            }

            if (session.payment_status === 'paid') {
              await supabase
                .from('event_tickets')
                .update({
                  status: 'paid',
                  stripe_payment_intent_id: sessionPaymentIntentId,
                })
                .eq('stripe_session_id', session.id)
                .eq('status', 'pending');

              const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
              const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
              await fetch(`${supabaseUrl}/functions/v1/send-event-ticket-confirmation`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${serviceKey}`,
                },
                body: JSON.stringify({ session_id: session.id }),
              });
            }
          } else {
            // FALLBACK: Handle purchases from Stripe Payment Links (no metadata)
            logStep("No recognized metadata type — attempting price-based fallback", { type: metadata.type, sessionId: session.id });

            try {
              // 1. Retrieve line items to identify what was purchased
              const lineItems = await stripe.checkout.sessions.listLineItems(session.id, { limit: 10 });
              const priceIds = lineItems.data
                .map((li: { price?: { id?: string } }) => li.price?.id)
                .filter(Boolean) as string[];

              logStep("Fallback: line item price IDs", { priceIds });

              if (priceIds.length === 0) {
                logStep("Fallback: no line items found, skipping", { sessionId: session.id });
              } else {
                // 2. Match price IDs against known products
                const matchedProduct = priceIds
                  .map((pid: string) => ({ priceId: pid, info: PRICE_ID_MAP[pid] }))
                  .find((m: { priceId: string; info: typeof PRICE_ID_MAP[string] | undefined }) => m.info);

                if (!matchedProduct || !matchedProduct.info) {
                  logStep("Fallback: no known price ID matched — logging for manual review", {
                    sessionId: session.id,
                    priceIds,
                    customerEmail: session.customer_details?.email,
                    amount: session.amount_total,
                  });
                } else {
                  const product = matchedProduct.info;
                  logStep("Fallback: matched product", { label: product.label, priceId: matchedProduct.priceId });

                  // 3. Look up the buyer by email
                  const customerEmail = session.customer_details?.email;
                  let matchedUserId: string | null = null;
                  let matchedMemberId: string | null = null;

                  if (customerEmail) {
                    // Check members table first
                    const { data: memberMatch } = await supabase
                      .from('members')
                      .select('id, user_id')
                      .ilike('email', customerEmail)
                      .maybeSingle();

                    if (memberMatch?.user_id) {
                      matchedUserId = memberMatch.user_id;
                      matchedMemberId = memberMatch.id;
                      logStep("Fallback: matched to member", { memberId: memberMatch.id, email: customerEmail });
                    } else {
                      // Check non_member_profiles
                      const { data: nonMemberMatch } = await supabase
                        .from('non_member_profiles')
                        .select('id, user_id')
                        .ilike('email', customerEmail)
                        .maybeSingle();

                      if (nonMemberMatch?.user_id) {
                        matchedUserId = nonMemberMatch.user_id;
                        logStep("Fallback: matched to non-member profile", { id: nonMemberMatch.id, email: customerEmail });
                      } else {
                        // AUTO-CREATE: No account found — create auth user + non_member_profile
                        logStep("Fallback: no account found — auto-creating account", { email: customerEmail });
                        try {
                          // Generate a random password (user will reset via email)
                          const randomPassword = crypto.randomUUID() + '!Aa1';
                          
                          const { data: newUser, error: createUserError } = await supabase.auth.admin.createUser({
                            email: customerEmail,
                            password: randomPassword,
                            email_confirm: true, // Skip email verification since they already paid
                            user_metadata: { source: 'payment_link' },
                          });

                          if (createUserError) {
                            // If user already exists, try to find them
                            if (createUserError.message?.includes('already been registered') || createUserError.message?.includes('already exists')) {
                              logStep("Fallback: user already exists in auth, looking up", { email: customerEmail });
                              const { data: existingUsers } = await supabase.auth.admin.listUsers();
                              const existingUser = existingUsers?.users?.find(
                                (u: { email?: string }) => u.email?.toLowerCase() === customerEmail.toLowerCase()
                              );
                              if (existingUser) {
                                matchedUserId = existingUser.id;
                                logStep("Fallback: found existing auth user", { userId: existingUser.id });
                                // Ensure non_member_profile exists
                                await supabase.from('non_member_profiles').upsert({
                                  user_id: existingUser.id,
                                  email: customerEmail,
                                  stripe_customer_id: session.customer as string || null,
                                }, { onConflict: 'user_id' });
                              }
                            } else {
                              logError(createUserError, "AUTO_CREATE_USER");
                            }
                          } else if (newUser?.user) {
                            matchedUserId = newUser.user.id;
                            logStep("Fallback: auth user created", { userId: newUser.user.id, email: customerEmail });

                            // Extract name from Stripe customer if available
                            let firstName: string | null = null;
                            let lastName: string | null = null;
                            const fullName = session.customer_details?.name;
                            if (fullName) {
                              const parts = fullName.trim().split(/\s+/);
                              firstName = parts[0] || null;
                              lastName = parts.slice(1).join(' ') || null;
                            }

                            // Create non_member_profile
                            const { error: profileError } = await supabase
                              .from('non_member_profiles')
                              .insert({
                                user_id: newUser.user.id,
                                email: customerEmail,
                                first_name: firstName,
                                last_name: lastName,
                                stripe_customer_id: session.customer as string || null,
                              });

                            if (profileError) {
                              logError(profileError, "AUTO_CREATE_PROFILE");
                            } else {
                              logStep("Fallback: non_member_profile created", { userId: newUser.user.id });
                            }

                            // Also create a profiles record for auth consistency
                            await supabase.from('profiles').upsert({
                              user_id: newUser.user.id,
                              email: customerEmail,
                              full_name: fullName || customerEmail,
                            }, { onConflict: 'user_id' });

                            // Send welcome email with password reset link
                            try {
                              // Generate password reset link
                              const { data: resetData } = await supabase.auth.admin.generateLink({
                                type: 'recovery',
                                email: customerEmail,
                              });

                              const resetUrl = resetData?.properties?.action_link || `${Deno.env.get('APP_BASE_URL') || 'https://stormwellnessclub.com'}/reset-password`;

                              await supabase.functions.invoke('send-email', {
                                body: {
                                  type: 'payment_link_welcome',
                                  to: customerEmail,
                                  data: {
                                    name: firstName || 'there',
                                    productLabel: product.label,
                                    resetUrl,
                                  },
                                },
                              });
                              logStep("Fallback: welcome email sent", { email: customerEmail });
                            } catch (emailError) {
                              logError(emailError, "AUTO_CREATE_WELCOME_EMAIL");
                              // Don't fail webhook for email errors
                            }
                          }
                        } catch (autoCreateError) {
                          logError(autoCreateError, "AUTO_CREATE_ACCOUNT");
                          // Don't fail webhook for auto-create errors
                        }
                      }
                    }
                  }

                  // 4. Create the record based on product type
                  if (product.productType === 'class_pass' && matchedUserId) {
                    const now = new Date();
                    const expiresAt = new Date(now);
                    expiresAt.setDate(expiresAt.getDate() + product.validityDays);

                    const pricePaid = (session.amount_total || 0) / 100;

                    const { error: insertError } = await supabase
                      .from('class_passes')
                      .insert({
                        user_id: matchedUserId,
                        member_id: matchedMemberId,
                        category: product.category as 'pilates_cycling' | 'aerobics',
                        pass_type: product.passType === 'tenPack' ? '10-pack' : 'single',
                        classes_total: product.classes,
                        classes_remaining: product.classes,
                        price_paid: pricePaid,
                        is_member_price: product.isMember,
                        purchased_at: now.toISOString(),
                        expires_at: expiresAt.toISOString(),
                        status: 'active',
                      });

                    if (insertError) {
                      logError(insertError, "FALLBACK_CLASS_PASS_INSERT");
                    } else {
                      logStep("Fallback: class pass created successfully", {
                        label: product.label,
                        userId: matchedUserId,
                        classes: product.classes,
                        email: customerEmail,
                      });
                    }
                  } else if (product.productType === 'class_pass' && !matchedUserId) {
                    logStep("Fallback: class pass purchased but could not create account — needs manual reconciliation", {
                      label: product.label,
                      email: customerEmail,
                      amount: session.amount_total,
                      sessionId: session.id,
                    });
                  } else if (product.productType === 'guest_pass') {
                    // For guest passes, still create the record if we have a user
                    if (matchedUserId) {
                      const now = new Date();
                      const expiresAt = new Date(now);
                      expiresAt.setDate(expiresAt.getDate() + 30); // 30 days to use guest pass

                      const { error: gpError } = await supabase
                        .from('guest_passes')
                        .insert({
                          user_id: matchedUserId,
                          guest_name: session.customer_details?.name || customerEmail || 'Guest',
                          guest_email: customerEmail,
                          price_paid: (session.amount_total || 0) / 100,
                          status: 'active',
                          expires_at: expiresAt.toISOString(),
                          valid_date: now.toISOString().split('T')[0],
                        });

                      if (gpError) {
                        logError(gpError, "FALLBACK_GUEST_PASS_INSERT");
                      } else {
                        logStep("Fallback: guest pass created", { userId: matchedUserId, email: customerEmail });
                      }
                    } else {
                      logStep("Fallback: guest pass purchased but no account — needs manual processing", {
                        email: customerEmail,
                        amount: session.amount_total,
                        sessionId: session.id,
                      });
                    }
                  }
                }
              }
            } catch (fallbackError) {
              logError(fallbackError, "PAYMENT_LINK_FALLBACK");
              // Don't fail the webhook for fallback errors
            }
          }
        } catch (checkoutError) {
          logError(checkoutError, "CHECKOUT_SESSION_COMPLETED");
          return errorResponse(checkoutError, "CHECKOUT_SESSION_COMPLETED");
        }
        break;
      }

      case 'customer.subscription.updated': {
        try {
          const subscription = event.data.object as Stripe.Subscription;
          logStep("Subscription updated", { 
            subscriptionId: subscription.id, 
            status: subscription.status 
          });

          // Find member by subscription ID
          const { data: memberData, error: memberError } = await supabase
            .from('members')
            .select('id, status, stripe_subscription_id, annual_fee_subscription_id')
            .or(`stripe_subscription_id.eq.${subscription.id},annual_fee_subscription_id.eq.${subscription.id}`)
            .maybeSingle();

          if (memberError) {
            logError(memberError, "SUBSCRIPTION_UPDATE_MEMBER_LOOKUP");
          } else if (memberData) {
            const isAnnualFeeSubscription = memberData.annual_fee_subscription_id === subscription.id;
            if (!isAnnualFeeSubscription && enteredMonthlyRenewal(subscription)) {
              // Re-fetch so a delayed webhook cannot replace the current bill type.
              const currentSubscription = await stripe.subscriptions.retrieve(subscription.id);
              if (enteredMonthlyRenewal(currentSubscription)) {
                const { error: billingError } = await supabase.from('members')
                  .update({ billing_type: 'monthly', updated_at: new Date().toISOString() })
                  .eq('id', memberData.id)
                  .eq('stripe_subscription_id', currentSubscription.id);
                if (billingError) throw billingError;
              }
            }
            const periodEndUnix = getSubscriptionPeriodEnd(subscription);
            const periodEnd = periodEndUnix
              ? new Date(periodEndUnix * 1000).toISOString().split('T')[0]
              : null;

            if (periodEnd) {
              const nextDateUpdate = isAnnualFeeSubscription
                ? { next_annual_fee_date: periodEnd, updated_at: new Date().toISOString() }
                : { next_billing_date: periodEnd, updated_at: new Date().toISOString() };

              const { error: nextDateError } = await supabase
                .from('members')
                .update(nextDateUpdate)
                .eq('id', memberData.id);

              if (nextDateError) {
                logError(nextDateError, 'SUBSCRIPTION_UPDATE_NEXT_DATE_SYNC');
              } else {
                logStep('Synced next payment date from subscription update', {
                  memberId: memberData.id,
                  subscriptionId: subscription.id,
                  isAnnualFeeSubscription,
                  periodEnd,
                });
              }
            }

            // Always sync the subscription_status column to match Stripe
            const { error: syncError } = await supabase
              .from('members')
              .update({ 
                subscription_status: isAnnualFeeSubscription ? memberData.status : subscription.status,
                updated_at: new Date().toISOString()
              })
              .eq('id', memberData.id);
            
            if (syncError) {
              logError(syncError, "SUBSCRIPTION_STATUS_SYNC");
            } else {
              logStep("Synced subscription_status", { memberId: memberData.id, status: subscription.status });
            }
            
            // Map Stripe subscription status to member status
            let newStatus: string;
            let reason: string;

            if (isAnnualFeeSubscription) {
              break;
            }

            if (subscription.status === 'past_due' || subscription.status === 'unpaid') {
              newStatus = 'past_due';
              reason = subscription.status === 'past_due' ? 'payment_past_due' : 'payment_unpaid';
            } else if (subscription.status === 'active') {
              // Only auto-activate members recovering from past_due
              // Do NOT auto-activate pending_activation members - they need explicit admin activation
              const currentMemberStatus = memberData.status;
              if (currentMemberStatus === 'pending_activation') {
                logStep("Subscription active but member is pending_activation - keeping pending (requires admin activation)", { memberId: memberData.id });
                // Still sync subscription_status but don't change member status
                break;
              }
              newStatus = 'active';
              reason = 'subscription_active';
            } else if (subscription.status === 'canceled' || subscription.status === 'incomplete_expired') {
              // POLICY: dues subs never auto-cancel the member from a webhook.
              // Smart Retries leaves failed subs as past_due. If Stripe still emits
              // canceled/incomplete_expired (manual Stripe action, fraud block, or first
              // invoice expired on a new sub), flip the member to past_due so the arrears
              // banner shows and admin can retry — but never null out stripe_subscription_id,
              // since the admin still needs it to look up invoices.
              if (memberData.stripe_subscription_id && memberData.stripe_subscription_id !== subscription.id) {
                logStep("Canceled sub does not match stored sub - ignoring", {
                  memberId: memberData.id,
                  canceledSubId: subscription.id,
                  storedSubId: memberData.stripe_subscription_id,
                });
                break;
              }
              newStatus = 'past_due';
              reason = subscription.status === 'canceled' ? 'subscription_canceled_kept_past_due' : 'subscription_incomplete_expired_kept_past_due';
              logStep("Dues sub canceled/expired — member kept as past_due, sub ID retained", {
                memberId: memberData.id,
                subscriptionId: subscription.id,
                stripeStatus: subscription.status,
              });
            } else if (subscription.status === 'incomplete') {
              // Payment failed on first attempt - don't activate, keep as pending
              // Keep the subscription ID but mark status as incomplete so we can track it
              newStatus = 'pending_activation';
              reason = 'initial_payment_failed';
              
              logStep("Subscription incomplete - payment failed, benefits frozen", { memberId: memberData.id });
            } else {
              // For other statuses (trialing, paused, etc.), keep current status or handle appropriately
              logStep("Subscription status not mapped", { status: subscription.status });
              break;
            }

            // Billing may only move members between active and past_due; the
            // database rule leaves frozen / cancelled / pending members untouched
            // (a frozen member's paused subscription still reports 'active').
            if (newStatus === 'active' || newStatus === 'past_due') {
              await applyBillingStatus(supabase, memberData.id, newStatus, reason, event.id);
            } else {
              logStep("Subscription status not applied to member (billing only sets active/past_due)", { memberId: memberData.id, newStatus, reason });
            }
          } else {
            logStep("Member not found for subscription", { subscriptionId: subscription.id });
          }
        } catch (subscriptionError) {
          logError(subscriptionError, "SUBSCRIPTION_UPDATED");
          return errorResponse(subscriptionError, "SUBSCRIPTION_UPDATED");
        }
        break;
      }

      case 'customer.subscription.deleted': {
        try {
          const subscription = event.data.object as Stripe.Subscription;
          logStep("Subscription deleted", { subscriptionId: subscription.id });

          // ── PT payment plan: cancelled or completed ──
          if (subscription.metadata?.type === 'pt_payment_plan') {
            let passIds = (subscription.metadata.pt_pass_ids ?? '')
              .split(',').map((s: string) => s.trim()).filter(Boolean);
            if (passIds.length === 0) {
              // Plans sold on a schedule carry no pass ids: match the package by the ids it saved.
              const scheduleId = typeof subscription.schedule === 'string' ? subscription.schedule : subscription.schedule?.id ?? null;
              const endedIds = [subscription.id, scheduleId].filter(Boolean) as string[];
              const { data: linked, error: linkedErr } = await supabase
                .from('pt_passes').select('id').in('stripe_subscription_id', endedIds);
              if (linkedErr) logError(linkedErr, 'PT_PLAN_ENDED_LOOKUP');
              passIds = (linked ?? []).map((p: { id: string }) => p.id);
            }
            if (passIds.length > 0) {
              const { data: rows } = await supabase
                .from('pt_passes')
                .select('id, payment_plan_installments_paid, payment_plan_total_installments')
                .in('id', passIds);
              for (const r of (rows ?? [])) {
                const paid = r.payment_plan_installments_paid ?? 0;
                const total = r.payment_plan_total_installments ?? 0;
                const complete = total > 0 && paid >= total;
                await supabase.from('pt_passes').update({
                  payment_plan_status: complete ? 'completed' : 'cancelled',
                }).eq('id', r.id);
              }
            }
            return successResponse({ pt_payment_plan_ended: true, subId: subscription.id });
          }


          // Find member by membership subscription ID first
          let memberData: { id: string; stripe_subscription_id?: string | null } | null = null;
          let isAnnualFeeSubscription = false;
          
          const { data: memberByDues, error: duesError } = await supabase
            .from('members')
            .select('id, stripe_subscription_id')
            .eq('stripe_subscription_id', subscription.id)
            .maybeSingle();

          if (duesError) {
            logError(duesError, "SUBSCRIPTION_DELETED_DUES_LOOKUP");
          }
          
          if (memberByDues) {
            memberData = memberByDues;
          } else {
            // Not found by dues subscription - check annual fee subscription
            const { data: memberByAnnualFee, error: annualFeeError } = await supabase
              .from('members')
              .select('id')
              .eq('annual_fee_subscription_id', subscription.id)
              .maybeSingle();
            
            if (annualFeeError) {
              logError(annualFeeError, "SUBSCRIPTION_DELETED_ANNUAL_FEE_LOOKUP");
            }
            
            if (memberByAnnualFee) {
              memberData = memberByAnnualFee;
              isAnnualFeeSubscription = true;
            }
          }

          if (memberData) {
            if (isAnnualFeeSubscription) {
              // Clear annual fee subscription ID only
              const { error: updateError } = await supabase
                .from('members')
                .update({ annual_fee_subscription_id: null })
                .eq('id', memberData.id);

              if (updateError) {
                logError(updateError, "SUBSCRIPTION_DELETED_ANNUAL_FEE_CLEAR");
              } else {
                logStep("Annual fee subscription deleted - cleared from member", { memberId: memberData.id });
              }
            } else {
              // Membership dues subscription deletion — DO NOT auto-cancel the member.
              // Per policy (Stripe is configured to leave failed subs as past_due, never auto-cancel),
              // any cancel event arriving here is either a manual Stripe dashboard action,
              // a fraud block, or an explicit admin cancellation already handled in-app.
              // We refuse to flip member.status to 'cancelled' from this webhook to preserve
              // the membership contract and keep billing_arrears tracking accurate.
              const cancelReason = (subscription as any)?.cancellation_details?.reason ?? null;
              logStep("IGNORING customer.subscription.deleted for dues sub — member NOT auto-cancelled", {
                memberId: memberData.id,
                subscriptionId: subscription.id,
                cancellation_reason: cancelReason,
              });

              try {
                await supabase.from('audit_logs').insert({
                  action: 'stripe_subscription_deleted_ignored',
                  entity_type: 'subscription',
                  entity_id: subscription.id,
                  metadata: {
                    member_id: memberData.id,
                    stripe_subscription_id: subscription.id,
                    cancellation_reason: cancelReason,
                    note: 'Dues sub deleted in Stripe — member intentionally NOT auto-cancelled. Admin must review.',
                    stripe_event_id: event.id,
                  },
                });
              } catch (auditErr) {
                logStep("Warning: failed to write audit log for ignored sub deletion", { error: String(auditErr) });
              }
              // Intentionally do NOT clear stripe_subscription_id or update member.status.
            }

          } else {
            logStep("Member not found for deleted subscription", { subscriptionId: subscription.id });
          }
        } catch (subscriptionError) {
          logError(subscriptionError, "SUBSCRIPTION_DELETED");
          return errorResponse(subscriptionError, "SUBSCRIPTION_DELETED");
        }
        break;
      }

      // `invoice.paid` is emitted for smart-retry recoveries and out-of-band
      // payments; it must run the same recovery logic so the past-due block
      // clears immediately instead of waiting for nightly reconciliation.
      case 'invoice.paid':
      case 'invoice.payment_succeeded': {
        try {
          const invoice = event.data.object as Stripe.Invoice;
          logStep("Payment succeeded", { 
            invoiceId: invoice.id, 
            customerId: invoice.customer,
            subscriptionId: getInvoiceSubscriptionId(invoice)
          });

          // ── PT payment plan handling (installment subscriptions) ──
          if (getInvoiceSubscriptionId(invoice)) {
            try {
              const subId = typeof getInvoiceSubscriptionId(invoice) === 'string'
                ? getInvoiceSubscriptionId(invoice)
                : getInvoiceSubscriptionId(invoice).id;
              const sub = await stripe.subscriptions.retrieve(subId);
              await inheritScheduleMetadata(stripe, sub);
              if (sub.metadata?.type === 'pt_payment_plan') {
                await rebindScheduleToSubscription(supabase, sub);
                // Phase 2C.5B2: a subscription schedule only materializes the
                // subscription when the first future installment bills, so bind it
                // to Storm's sold package and installment rows on first sight.
                const saleRef = sub.metadata.pt_sale_ref ?? null;
                if (saleRef) {
                  const { error: bindErr } = await supabase.rpc('pt_bind_plan_subscription', {
                    p_sale_ref: saleRef, p_subscription_id: subId,
                  });
                  if (bindErr) logError(bindErr, 'PT_PLAN_BIND');
                }
                // Phase 2C.5B2: mark Storm's authoritative installment row paid.
                // Idempotent on the Stripe invoice id — replays update once logically.
                // The paid/remaining rollup onto the package is derived from the
                // installment rows inside this RPC; nothing increments counters here,
                // otherwise a replay would inflate the client's paid total.
                const invoicePaymentIntentId = await resolveInvoicePaymentIntentId(stripe, invoice);
                const { data: recRes, error: recErr } = await supabase.rpc('pt_reconcile_installment', {
                  p_subscription_id: subId,
                  p_stripe_invoice_id: invoice.id,
                  p_outcome: 'paid',
                  p_amount_cents: invoice.amount_paid ?? invoice.amount_due ?? 0,
                  p_payment_intent_id: invoicePaymentIntentId,
                });
                if (recErr) logError(recErr, 'PT_INSTALLMENT_RECONCILE');
                else logStep('PT installment reconciled', recRes);
                // Phase 2C: the installment is real money — record it once in the
                // PT ledger (idempotent on the Stripe invoice id) so it appears in
                // PT payment history and the member's financial view.
                const { data: instRes, error: instErr } = await supabase.rpc('pt_record_installment_payment', {
                  p_subscription_id: subId,
                  p_stripe_invoice_id: invoice.id,
                  p_amount_cents: invoice.amount_paid ?? invoice.amount_due ?? 0,
                  p_paid_at: new Date().toISOString(),
                  p_payment_intent_id: invoicePaymentIntentId,
                });
                if (instErr) logError(instErr, 'PT_INSTALLMENT_RECORD');
                else logStep('PT installment money recorded', instRes);
                return successResponse({ pt_payment_plan: true, subId });
              }
            } catch (ptPlanErr) {
              logError(ptPlanErr, 'PT_PAYMENT_PLAN_SUCCEEDED');
            }
          }

          // Basil invoices carry no payment_intent / charge: resolve them so the
          // payment row has its charge id and the receipt shows the real card.
          const paidDetails = await resolveInvoicePaymentDetails(stripe, invoice);
          const paymentIntentId = paidDetails.paymentIntentId;
          const chargeId = paidDetails.chargeId;
          const paymentMethodId = paidDetails.paymentMethodId;
          const paymentMethodType = paidDetails.paymentMethodType;
          const cardBrand = paidDetails.cardBrand;
          const cardLast4 = paidDetails.cardLast4;

          if (!getInvoiceSubscriptionId(invoice)) {
            try {
              const nonMemberChargeType = await resolveNonSubscriptionChargeType(stripe, invoice);
              const customerId = typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id ?? null;

              if (!customerId) {
                logStep("Non-subscription invoice missing customer; skipping payment_attempt insert", { invoiceId: invoice.id });
                break;
              }

              const { data: nonMemberProfile, error: nonMemberLookupError } = await supabase
                .from('non_member_profiles')
                .select('id, email, user_id')
                .eq('stripe_customer_id', customerId)
                .maybeSingle();

              if (nonMemberLookupError) {
                logError(nonMemberLookupError, 'INVOICE_PAYMENT_SUCCEEDED_NON_MEMBER_LOOKUP');
                break;
              }

              if (!nonMemberProfile) {
                logStep("Non-subscription invoice customer not found in non_member_profiles", { invoiceId: invoice.id, customerId });
                break;
              }

              const attemptId = await upsertNonMemberPaymentAttempt(supabase, {
                amount: (invoice.amount_paid || invoice.amount_due || 0) / 100,
                attemptNumber: invoice.attempt_count || 1,
                chargeId,
                currency: invoice.currency || 'usd',
                invoiceId: invoice.id,
                invoiceNumber: invoice.number || null,
                metadata: {
                  billing_reason: invoice.billing_reason,
                  card_brand: cardBrand,
                  card_last4: cardLast4,
                  charge_type: nonMemberChargeType,
                  customer_id: customerId,
                  line_item_count: invoice.lines?.data?.length || 0,
                  non_member_user_id: nonMemberProfile.user_id,
                },
                nonMemberProfileId: nonMemberProfile.id,
                paymentMethodId,
                paymentMethodType,
                stripePaymentIntentId: paymentIntentId,
                succeededAt: new Date().toISOString(),
              });

              logStep("Non-subscription payment attempt recorded", {
                attemptId,
                chargeType: nonMemberChargeType,
                customerId,
                invoiceId: invoice.id,
                nonMemberProfileId: nonMemberProfile.id,
              });
            } catch (nonSubscriptionError) {
              logError(nonSubscriptionError, 'INVOICE_PAYMENT_SUCCEEDED_NON_SUBSCRIPTION');
            }
            break;
          }

          // Check if this is a Kids Care Pass renewal
          const kidsCarePeriod = kidsCareRenewalPeriod(invoice);
          const isKidsCareInvoice = kidsCarePeriod !== null;

          if (isKidsCareInvoice) {
            logStep("Kids Care Pass renewal detected", { subscriptionId: getInvoiceSubscriptionId(invoice) });

            try {
              const subscription = await stripe.subscriptions.retrieve(getInvoiceSubscriptionId(invoice) as string);
              let subUserId: string | undefined = subscription.metadata?.user_id;
              let subMemberId: string | undefined = subscription.metadata?.member_id;

              const subscriptionCustomerId = typeof subscription.customer === 'string'
                ? subscription.customer
                : subscription.customer?.id;

              // Fallback: resolve user via Stripe customer id when metadata is missing.
              // Some legacy Kids Care subscriptions were created without metadata, which
              // previously caused the renewal to be silently skipped.
              if (!subUserId && subscriptionCustomerId) {
                const { data: memberByCustomer } = await supabase
                  .from('members')
                  .select('id, user_id')
                  .eq('stripe_customer_id', subscriptionCustomerId)
                  .maybeSingle();

                if (memberByCustomer?.user_id) {
                  subUserId = memberByCustomer.user_id;
                  subMemberId = subMemberId || memberByCustomer.id;
                  logStep("Kids Care renewal: resolved user via members.stripe_customer_id", {
                    subscriptionId: subscription.id,
                    customerId: subscriptionCustomerId,
                    userId: subUserId,
                    memberId: subMemberId,
                  });
                } else {
                  const { data: nonMemberByCustomer } = await supabase
                    .from('non_member_profiles')
                    .select('id, user_id')
                    .eq('stripe_customer_id', subscriptionCustomerId)
                    .maybeSingle();

                  if (nonMemberByCustomer?.user_id) {
                    subUserId = nonMemberByCustomer.user_id;
                    logStep("Kids Care renewal: resolved user via non_member_profiles.stripe_customer_id", {
                      subscriptionId: subscription.id,
                      customerId: subscriptionCustomerId,
                      userId: subUserId,
                    });
                  }
                }
              }

              if (subUserId && kidsCarePeriod) {
                const renewalPaymentIntentId = await resolveInvoicePaymentIntentId(stripe, invoice);
                if (!renewalPaymentIntentId) throw new Error(`Missing payment reference for childcare invoice ${invoice.id}`);
                // One row per paid cycle, never reset another child's pass or consumed sessions.
                const { data: fulfilledPass, error: lookupError } = await supabase.from('class_passes')
                  .select('id').eq('stripe_payment_intent_id', renewalPaymentIntentId).maybeSingle();
                if (lookupError) throw lookupError;
                if (!fulfilledPass) {
                const { error: renewalError } = await supabase.from('class_passes').insert({
                  user_id: subUserId,
                  member_id: subMemberId || null,
                  category: 'other',
                  pass_type: 'kids_care',
                  classes_total: 16,
                  classes_remaining: 16,
                  price_paid: (invoice.amount_paid || 0) / 100,
                  is_member_price: true,
                  purchased_at: kidsCarePeriod.purchasedAt,
                  expires_at: kidsCarePeriod.expiresAt,
                  stripe_payment_intent_id: renewalPaymentIntentId,
                  status: 'active',
                });
                if (renewalError && renewalError.code !== '23505') throw renewalError;
                }
                logStep("Kids Care paid cycle fulfilled", { userId: subUserId, invoiceId: invoice.id, ...kidsCarePeriod });
              } else {
                // Could not resolve a user from metadata or customer — surface as an error
                // so the missed renewal shows up in logs instead of silently dropping.
                logError(
                  new Error(
                    `Kids Care renewal: could not resolve user. subscriptionId=${subscription.id}, customerId=${subscriptionCustomerId ?? 'unknown'}, invoiceId=${invoice.id}`
                  ),
                  "KIDS_CARE_RENEWAL_NO_USER"
                );
              }
            } catch (renewError) {
              logError(renewError, "KIDS_CARE_RENEWAL");
            }
            // Don't break — continue to process payment attempt logging below
          }

          const { memberData, subscriptionType, memberError } = await resolveSubscriptionInvoiceMember(
            supabase,
            invoice,
            'id, status, email, first_name, last_name, stripe_subscription_id, annual_fee_subscription_id',
          );

          // The subscription the bill belongs to decides what it pays for.
          const annualFeeInvoice = subscriptionType === 'annual_fee';

          if (memberError) {
            logError(memberError, "INVOICE_PAYMENT_SUCCEEDED_MEMBER_LOOKUP");
          } else if (memberData) {
            // ── Dunning recovery: if this invoice was tracked in active dunning, clear it and notify ──
            if (!annualFeeInvoice) {
              await markDunningRecovered(supabase, {
                member: { id: memberData.id, email: (memberData as any).email, first_name: (memberData as any).first_name },
                invoice,
              });
            }

            // Block check: if member's email is blocked, refund and cancel
            const { data: memberEmail } = await supabase
              .from('members')
              .select('email')
              .eq('id', memberData.id)
              .maybeSingle();
            if (memberEmail?.email) {
              const { data: blockedMember } = await supabase
                .from('blocked_persons')
                .select('id')
                .ilike('email', memberEmail.email.toLowerCase())
                .maybeSingle();
              if (blockedMember) {
                logStep("BLOCKED person payment detected — refunding and cancelling", { memberId: memberData.id, email: memberEmail.email });
                // Refund the payment
                try {
                  const piId = paymentIntentId;
                  if (piId) {
                    await stripe.refunds.create({ payment_intent: piId });
                    logStep("Refund created for blocked person", { paymentIntentId: piId });
                  }
                } catch (refundErr) {
                  logError(refundErr, "BLOCKED_PERSON_REFUND");
                }
                // Cancel the subscription
                try {
                  const subId = getInvoiceSubscriptionId(invoice) as string;
                  if (subId) {
                    await stripe.subscriptions.cancel(subId);
                    logStep("Subscription cancelled for blocked person", { subscriptionId: subId });
                  }
                } catch (cancelErr) {
                  logError(cancelErr, "BLOCKED_PERSON_CANCEL_SUB");
                }
                return successResponse({ blocked: true, memberId: memberData.id });
              }
            }
            const chargeType: InvoiceChargeType = annualFeeInvoice ? 'annual_fee' : 'membership_dues';

            // Log successful payment attempt
            const { error: logAttemptError } = await supabase.rpc('log_payment_attempt', {
              p_member_id: memberData.id,
              p_stripe_invoice_id: invoice.id,
              p_stripe_payment_intent_id: paymentIntentId,
              p_stripe_charge_id: chargeId,
              p_stripe_subscription_id: getInvoiceSubscriptionId(invoice) as string,
              p_invoice_number: invoice.number || null,
              p_amount: invoice.amount_paid / 100, // Convert from cents
              p_currency: invoice.currency || 'usd',
              p_status: 'succeeded',
              p_attempt_number: invoice.attempt_count || 1,
              p_payment_method_id: paymentMethodId,
              p_payment_method_type: paymentMethodType,
              p_succeeded_at: new Date().toISOString(),
              p_metadata: {
                charge_type: chargeType,
                billing_reason: invoice.billing_reason,
                service_period_start: invoiceServicePeriod(invoice).start,
                service_period_end: invoiceServicePeriod(invoice).end,
                card_brand: cardBrand,
                card_last4: cardLast4
              }
            });

            if (logAttemptError) {
              logError(logAttemptError, "INVOICE_PAYMENT_SUCCEEDED_LOG");
              console.error("[PAYMENT_TRACKING_DRIFT] log_payment_attempt(succeeded) failed", logAttemptError);
            }

            // ── Upsert billing_arrears ledger: mark this period as paid ──
            try {
              // Service dates come from the bill's lines; the invoice header holds the previous period.
              const servicePeriod = invoiceServicePeriod(invoice);
              const periodStart = servicePeriod.start ?? new Date().toISOString().split('T')[0];
              const periodEnd = servicePeriod.end ?? periodStart;
              const billingType = annualFeeInvoice ? 'annual_fee' : 'membership_dues';

              const { error: arrUpsertErr } = await supabase
                .from('billing_arrears')
                .upsert({
                  member_id: memberData.id,
                  stripe_invoice_id: invoice.id,
                  billing_type: billingType,
                  period_start: periodStart,
                  period_end: periodEnd,
                  amount_due_cents: invoice.amount_due || 0,
                  amount_paid_cents: invoice.amount_paid || 0,
                  stripe_subscription_id: getInvoiceSubscriptionId(invoice) as string,
                  stripe_payment_intent_id: paymentIntentId,
                  status: 'paid',
                  attempt_count: invoice.attempt_count || 1,
                  paid_at: new Date().toISOString(),
                  failure_code: null,
                  failure_message: null,
                  decline_code: null,
                  next_retry_at: null,
                  updated_at: new Date().toISOString(),
                }, { onConflict: 'member_id,stripe_invoice_id' });

              if (arrUpsertErr) {
                logError(arrUpsertErr, "BILLING_ARREARS_UPSERT_SUCCEEDED");
              } else {
                logStep("Billing arrears marked paid", { memberId: memberData.id, invoiceId: invoice.id });
              }
            } catch (arrErr) {
              logError(arrErr, "BILLING_ARREARS_UPSERT_SUCCEEDED");
            }

            // Moving a billing date makes Stripe issue a $0 bill: it pays for nothing.
            const isDateChangeBill = (invoice.amount_due || 0) === 0 && invoice.billing_reason === 'subscription_update';

            // Handle annual fee subscription renewals
            if (isDateChangeBill) {
              logStep("Zero bill from a billing date change: no credits, fee record or receipt", { invoiceId: invoice.id });
            } else if (annualFeeInvoice) {
              // Update annual_fee_paid_at on annual fee subscription renewal
              const { error: annualFeeUpdateError } = await supabase
                .from('members')
                .update({
                  annual_fee_paid_at: new Date().toISOString(),
                })
                .eq('id', memberData.id);

              if (annualFeeUpdateError) {
                logError(annualFeeUpdateError, "ANNUAL_FEE_RENEWAL_UPDATE");
              } else {
                logStep("Annual fee renewal recorded", { memberId: memberData.id });

                // Send receipt email for annual fee renewal
                try {
                  const { data: fullMemberData } = await supabase
                    .from('members')
                    .select('email, first_name, last_name, membership_type')
                    .eq('id', memberData.id)
                    .single();

                  if (fullMemberData?.email && (invoice.amount_paid || 0) > 0) {
                    const tierName = getTierName(fullMemberData.membership_type || 'silver');
                    const tierDisplay = tierName.charAt(0).toUpperCase() + tierName.slice(1);
                    const memberName = `${fullMemberData.first_name || ''} ${fullMemberData.last_name || ''}`.trim() || 'Member';
                    
                    // Get subscription for next billing date
                    const subscription = await stripe.subscriptions.retrieve(getInvoiceSubscriptionId(invoice) as string);
                    const nextBillingDate = formatSubscriptionNextBillingDate(subscription);

                    const paymentDateStr = new Date(invoice.created * 1000).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric'
                    });

                    await sendInvoiceReceiptOnce(supabase, invoice.id as string, {
                        type: 'charge_confirmation',
                        to: fullMemberData.email,
                        data: {
                          name: memberName,
                          description: `Annual Club Fee — ${tierDisplay}`,
                          amount: (invoice.amount_paid / 100).toFixed(2),
                          paymentDate: paymentDateStr,
                          nextBillingDate: nextBillingDate,
                          cardBrand: cardBrand || 'Unknown',
                          cardLast4: cardLast4 || '****',
                        },
                    });

                    logStep("Receipt email sent for annual fee", { memberId: memberData.id, email: fullMemberData.email });
                  }
                } catch (emailError) {
                  logError(emailError, "RECEIPT_EMAIL_ANNUAL_FEE");
                  // Don't fail webhook for email errors
                }
              }
            } else {
              // Sync subscription_status to 'active' on successful payment
              const { error: syncError } = await supabase
                .from('members')
                .update({ 
                  subscription_status: 'active',
                  updated_at: new Date().toISOString()
                })
                .eq('id', memberData.id);
              
              if (syncError) {
                logError(syncError, "SUBSCRIPTION_STATUS_SYNC_PAYMENT_SUCCEEDED");
              } else {
                logStep("Synced subscription_status to active", { memberId: memberData.id });
              }
              
              // Payment received: a past-due member returns to active. Activation of
              // pending members stays a staff decision (the database rule skips them).
              if (memberData.status === 'past_due') {
                await applyBillingStatus(supabase, memberData.id, 'active', 'payment_succeeded', event.id);
              }

              // Create monthly credits for successful subscription renewal.
              // This goes through an atomic DB function so a late-paid invoice can
              // add usable credits to the current cycle without failing on the
              // member_credits unique constraint, while Stripe webhook retries stay
              // idempotent per invoice + credit type.
              try {
                // Get member tier to determine credit amounts
                const { data: memberInfo } = await supabase
                  .from('members')
                  .select('membership_type, user_id, membership_start_date')
                  .eq('id', memberData.id)
                  .single();

                if (memberInfo && memberInfo.user_id) {
                  const tierName = getTierName(memberInfo.membership_type || 'silver');
                  const tierCredits = TIER_CREDITS[tierName] || TIER_CREDITS.silver;

                  // Determine the member's LIVE billing cycle from Stripe so late
                  // payments don't produce credits that are already expired.
                  // Invoice period_start/period_end reflect the invoice's window,
                  // which for a past-due invoice paid late is already in the past.
                  let cycleStartUnix: number | null = invoice.period_start ?? null;
                  let cycleEndUnix: number | null = invoice.period_end ?? null;
                  let usedLiveCycle = false;

                  try {
                    const liveSub = await stripe.subscriptions.retrieve(getInvoiceSubscriptionId(invoice) as string);
                    const liveStart = (liveSub as unknown as { current_period_start?: number }).current_period_start
                      ?? liveSub.items?.data?.[0]?.current_period_start
                      ?? null;
                    const liveEnd = (liveSub as unknown as { current_period_end?: number }).current_period_end
                      ?? liveSub.items?.data?.[0]?.current_period_end
                      ?? null;

                    // If the invoice period ended in the past, this was a late payment.
                    // Use the live subscription cycle instead so credits are usable.
                    const invoiceEndMs = (invoice.period_end || 0) * 1000;
                    const isLatePayment = invoiceEndMs > 0 && invoiceEndMs < Date.now();
                    if (isLatePayment && liveStart && liveEnd) {
                      cycleStartUnix = liveStart;
                      cycleEndUnix = liveEnd;
                      usedLiveCycle = true;
                      logStep("Late payment detected — using live subscription cycle", {
                        memberId: memberData.id,
                        invoicePeriodEnd: new Date(invoiceEndMs).toISOString(),
                        liveCycleStart: new Date(liveStart * 1000).toISOString(),
                        liveCycleEnd: new Date(liveEnd * 1000).toISOString(),
                      });
                    }
                  } catch (subFetchErr) {
                    logError(subFetchErr, "CREDIT_RENEWAL_LIVE_CYCLE_LOOKUP");
                  }

                  let cycleStart = cycleStartUnix ? new Date(cycleStartUnix * 1000) : new Date();
                  let cycleEnd = cycleEndUnix ? new Date(cycleEndUnix * 1000) : new Date();

                  // Absolute safety net: never issue credits with expires_at in the past.
                  if (cycleEnd.getTime() <= Date.now()) {
                    cycleStart = new Date();
                    cycleEnd = new Date();
                    cycleEnd.setDate(cycleEnd.getDate() + 30);
                    logStep("Cycle end still in past after live lookup — rolling forward 30 days", {
                      memberId: memberData.id,
                    });
                  }

                  cycleEnd.setDate(cycleEnd.getDate() - 1); // End day before next billing
                  const expiresAt = new Date(cycleEnd);
                  expiresAt.setHours(23, 59, 59, 999);

                  const cycleStartStr = cycleStart.toISOString().split('T')[0];
                  const cycleEndStr = cycleEnd.toISOString().split('T')[0];

                  const creditTypes = ['class', 'red_light', 'dry_cryo'] as const;
                  const grantResults: Array<{ creditType: string; result: unknown }> = [];
                  let grantedCount = 0;
                  let alreadyProcessedCount = 0;

                  for (const creditType of creditTypes) {
                    const amount = tierCredits[creditType];
                    if (amount <= 0) continue;

                    const { data: grantResult, error: grantError } = await supabase.rpc('grant_monthly_membership_credit', {
                      p_member_id: memberData.id,
                      p_user_id: memberInfo.user_id,
                      p_stripe_invoice_id: invoice.id,
                      p_stripe_subscription_id: getInvoiceSubscriptionId(invoice) as string,
                      p_credit_type: creditType,
                      p_amount: amount,
                      p_cycle_start: cycleStartStr,
                      p_cycle_end: cycleEndStr,
                      p_expires_at: expiresAt.toISOString(),
                      p_source: 'stripe_webhook',
                      p_metadata: {
                        tier: tierName,
                        invoice_period_start: invoice.period_start,
                        invoice_period_end: invoice.period_end,
                        billing_reason: invoice.billing_reason,
                        used_live_cycle: usedLiveCycle,
                        stripe_event_id: event.id,
                      },
                    });

                    if (grantError) {
                      logError(grantError, `CREDIT_RENEWAL_${creditType}`);
                      continue;
                    }

                    const alreadyProcessed = Boolean((grantResult as { already_processed?: boolean } | null)?.already_processed);
                    if (alreadyProcessed) alreadyProcessedCount += 1;
                    else grantedCount += 1;
                    grantResults.push({ creditType, result: grantResult });
                  }

                  if (grantedCount > 0 || alreadyProcessedCount > 0) {
                    logStep("Monthly credits grant processed", {
                      memberId: memberData.id,
                      grantedCount,
                      alreadyProcessedCount,
                      tier: tierName,
                      cycleStart: cycleStartStr,
                      cycleEnd: cycleEndStr,
                      usedLiveCycle,
                      grantResults,
                    });
                  } else {
                    logStep("Monthly credits skipped because tier has no credits", {
                      memberId: memberData.id,
                      tier: tierName,
                      cycleStart: cycleStartStr,
                      usedLiveCycle,
                    });
                    }
                }
              } catch (creditRenewalError) {
                logError(creditRenewalError, "CREDIT_RENEWAL");
              }

              // ── Apply pending tier change (scheduled downgrade) ──
              try {
                const { data: pendingMember } = await supabase
                  .from('members')
                  .select('pending_tier_change, membership_type, stripe_subscription_id, stripe_customer_id, gender, billing_type, is_founding_member')
                  .eq('id', memberData.id)
                  .single();

                if (pendingMember?.pending_tier_change && pendingMember.stripe_subscription_id) {
                  const pendingTier = pendingMember.pending_tier_change.toLowerCase().replace(' membership', '');
                  logStep("Applying pending tier change", { memberId: memberData.id, pendingTier });

                  // Determine new price ID
                  const MEMBERSHIP_PRICES: Record<string, Record<string, Record<string, string | null>>> = {
                    silver: {
                      monthly: { women: 'price_1Sl9llLyZrsSqLhsJhm0MdJi', men: 'price_1Sl9mBLyZrsSqLhsas4CTChz' },
                      annual: { women: 'price_1Sl9x2LyZrsSqLhsYLtI7doB', men: 'price_1Sl9yLLyZrsSqLhsG6NiPqH5' },
                    },
                    gold: {
                      monthly: { women: 'price_1Sl9pvLyZrsSqLhsIWyf2WwX', men: 'price_1Sl9quLyZrsSqLhs6PPn9AeL' },
                      annual: { women: 'price_1SlA0bLyZrsSqLhsOIdyhLo7', men: 'price_1SlA11LyZrsSqLhsfSqUElkE' },
                    },
                    platinum: {
                      monthly: { women: 'price_1Sl9r7LyZrsSqLhs5RBuy2f7', men: 'price_1Sl9roLyZrsSqLhsQCydIccE' },
                      annual: { women: 'price_1SlA1cLyZrsSqLhsAXXQEqVx', men: 'price_1SlA1oLyZrsSqLhstHpodZzv' },
                    },
                    diamond: {
                      monthly: { women: 'price_1Sl9wILyZrsSqLhsLjYqkoqq', men: null },
                      annual: { women: 'price_1SlA1zLyZrsSqLhsbJMZ0za2', men: null },
                    },
                  };

                  const normalizedGender = (pendingMember.gender?.toLowerCase() === 'male' || pendingMember.gender?.toLowerCase() === 'men') ? 'men' : 'women';
                  const billingInterval = pendingMember.billing_type || (pendingMember.is_founding_member ? 'annual' : 'monthly');
                  const newPriceId = MEMBERSHIP_PRICES[pendingTier]?.[billingInterval]?.[normalizedGender];

                  if (newPriceId) {
                    // Retrieve current subscription and swap price with no proration (already on new cycle)
                    const currentSub = await stripe.subscriptions.retrieve(pendingMember.stripe_subscription_id);
                    const subItem = currentSub.items.data[0];

                    if (subItem) {
                      // Build update items: swap main price
                      const updateItems: any[] = [{ id: subItem.id, price: newPriceId }];

                      // Find and update the processing fee subscription item
                      const newBasePrice = await stripe.prices.retrieve(newPriceId);
                      const newBaseAmountCents = newBasePrice.unit_amount || 0;
                      const interval = (newBasePrice.recurring?.interval as 'month' | 'year') || 'month';

                      // Look for existing processing fee item on the subscription
                      const processingFeeItem = currentSub.items.data.find((item: any) => {
                        const desc = item.price?.product?.toString() || '';
                        const nickname = item.price?.nickname || '';
                        const metadata = item.price?.metadata || {};
                        return metadata.type === 'processing_fee' || 
                               nickname.toLowerCase().includes('processing fee');
                      });

                      // Also check by fetching product details for each non-main item
                      let feeItemToUpdate = processingFeeItem;
                      if (!feeItemToUpdate && currentSub.items.data.length > 1) {
                        for (const item of currentSub.items.data) {
                          if (item.id === subItem.id) continue; // skip main item
                          try {
                            const product = await stripe.products.retrieve(item.price.product as string);
                            if (product.name === 'Processing Fee' || product.metadata?.type === 'processing_fee') {
                              feeItemToUpdate = item;
                              break;
                            }
                          } catch (_e) { /* skip */ }
                        }
                      }

                      if (feeItemToUpdate && newBaseAmountCents > 0) {
                        // Get or create a new recurring processing fee price for the new tier amount
                        const newFeePriceId = await getOrCreateRecurringProcessingFeePrice(stripe, newBaseAmountCents, interval);
                        if (newFeePriceId) {
                          updateItems.push({ id: feeItemToUpdate.id, price: newFeePriceId });
                          const newFeeCents = calculateProcessingFee(newBaseAmountCents);
                          logStep("Updating processing fee for tier change", {
                            oldFeeItemId: feeItemToUpdate.id,
                            newFeePriceId,
                            newFeeCents,
                            newBaseAmountCents,
                          });
                        }
                      } else if (!feeItemToUpdate && newBaseAmountCents > 0) {
                        // No existing fee item found — add one
                        const newFeePriceId = await getOrCreateRecurringProcessingFeePrice(stripe, newBaseAmountCents, interval);
                        if (newFeePriceId) {
                          updateItems.push({ price: newFeePriceId, quantity: 1 });
                          logStep("Adding missing processing fee for tier change", { newFeePriceId });
                        }
                      }

                      await stripe.subscriptions.update(pendingMember.stripe_subscription_id, {
                        items: updateItems,
                        proration_behavior: 'none',
                        metadata: {
                          ...currentSub.metadata,
                          tier: pendingTier,
                          previous_tier: getTierName(pendingMember.membership_type || 'silver'),
                          tier_changed_at: new Date().toISOString(),
                          tier_changed_by: 'webhook_scheduled',
                        },
                      });

                      // Update member record: apply tier and clear pending fields
                      const capitalizedTier = pendingTier.charAt(0).toUpperCase() + pendingTier.slice(1);
                      await supabase
                        .from('members')
                        .update({
                          membership_type: capitalizedTier,
                          pending_tier_change: null,
                          pending_tier_change_at: null,
                          pending_tier_change_by: null,
                          updated_at: new Date().toISOString(),
                        })
                        .eq('id', memberData.id);

                      logStep("Pending tier change applied", { memberId: memberData.id, newTier: capitalizedTier });
                    }
                  } else {
                    logStep("Invalid pending tier or price not found", { pendingTier, gender: normalizedGender, billing: billingInterval });
                  }
                }
              } catch (pendingTierError) {
                logError(pendingTierError, "PENDING_TIER_CHANGE");
                // Don't fail the webhook for pending tier change errors
              }

              // Send receipt email for membership dues renewal
              try {
                const { data: fullMemberData } = await supabase
                  .from('members')
                  .select('email, first_name, last_name, membership_type')
                  .eq('id', memberData.id)
                  .single();

                if (fullMemberData?.email && (invoice.amount_paid || 0) > 0) {
                  const tierName = getTierName(fullMemberData.membership_type || 'silver');
                  const tierDisplay = tierName.charAt(0).toUpperCase() + tierName.slice(1);
                  const memberName = `${fullMemberData.first_name || ''} ${fullMemberData.last_name || ''}`.trim() || 'Member';
                  
                  // Get subscription for next billing date
                  const subscription = await stripe.subscriptions.retrieve(getInvoiceSubscriptionId(invoice) as string);
                  const nextBillingDate = formatSubscriptionNextBillingDate(subscription);

                  const paymentDateStr = new Date(invoice.created * 1000).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric'
                  });

                  await sendInvoiceReceiptOnce(supabase, invoice.id as string, {
                      type: 'charge_confirmation',
                      to: fullMemberData.email,
                      data: {
                        name: memberName,
                        description: `Membership Dues - ${tierDisplay}`,
                        amount: (invoice.amount_paid / 100).toFixed(2),
                        paymentDate: paymentDateStr,
                        nextBillingDate: nextBillingDate,
                        cardBrand: cardBrand || 'Unknown',
                        cardLast4: cardLast4 || '****',
                      },
                  });

                  logStep("Receipt email sent for membership dues", { memberId: memberData.id, email: fullMemberData.email });
                }
              } catch (emailError) {
                logError(emailError, "RECEIPT_EMAIL_MEMBERSHIP");
                // Don't fail webhook for email errors
                // Don't fail the webhook for credit creation issues
              }
            }
          } else {
            logStep("Member not found for invoice", { subscriptionId: getInvoiceSubscriptionId(invoice) });
          }
        } catch (invoiceError) {
          logError(invoiceError, "INVOICE_PAYMENT_SUCCEEDED");
          return errorResponse(invoiceError, "INVOICE_PAYMENT_SUCCEEDED");
        }
        break;
      }

      case 'invoice.payment_failed': {
        try {
          const invoice = event.data.object as Stripe.Invoice;
          logStep("Payment failed", { 
            invoiceId: invoice.id, 
            customerId: invoice.customer,
            subscriptionId: getInvoiceSubscriptionId(invoice)
          });

          // Only process subscription invoices
          if (!getInvoiceSubscriptionId(invoice)) {
            logStep("Skipping non-subscription invoice", { invoiceId: invoice.id });
            break;
          }

          // ── PT payment plan: mark past_due on failed installment ──
          try {
            const subId = typeof getInvoiceSubscriptionId(invoice) === 'string'
              ? getInvoiceSubscriptionId(invoice)
              : (getInvoiceSubscriptionId(invoice) as any).id;
            const sub = await stripe.subscriptions.retrieve(subId);
            await inheritScheduleMetadata(stripe, sub);
            if (sub.metadata?.type === 'pt_payment_plan') {
              await rebindScheduleToSubscription(supabase, sub);
              const saleRef = sub.metadata.pt_sale_ref ?? null;
              if (saleRef) {
                const { error: bindErr } = await supabase.rpc('pt_bind_plan_subscription', {
                  p_sale_ref: saleRef, p_subscription_id: subId,
                });
                if (bindErr) logError(bindErr, 'PT_PLAN_BIND_FAILED_INVOICE');
              }
              const passIds = (sub.metadata.pt_pass_ids ?? '')
                .split(',').map((s: string) => s.trim()).filter(Boolean);
              if (passIds.length > 0) {
                await supabase.from('pt_passes')
                  .update({ payment_plan_status: 'past_due' })
                  .in('id', passIds);
              }
              // Phase 2C.5B2: the same authoritative installment carries the failure,
              // so the failed-payment center and retries act on one obligation.
              const { error: recErr } = await supabase.rpc('pt_reconcile_installment', {
                p_subscription_id: subId,
                p_stripe_invoice_id: invoice.id,
                p_outcome: 'failed',
                p_amount_cents: invoice.amount_due ?? 0,
                p_failure_reason: (invoice as any).last_payment_error?.message ?? 'Card was declined',
              });
              if (recErr) logError(recErr, 'PT_INSTALLMENT_RECONCILE_FAILED');
              // Phase 2C: register the failed installment as a PT-scoped dunning
              // obligation so it appears in the failed-payment center with attempt
              // counts, and so membership dunning never chases it.
              const { error: dunErr } = await supabase.rpc('pt_register_failed_installment', {
                p_subscription_id: subId,
                p_stripe_invoice_id: invoice.id,
                p_customer_id: typeof invoice.customer === 'string' ? invoice.customer : null,
                p_amount_cents: invoice.amount_due ?? 0,
                p_failure_reason: (invoice as any).last_finalization_error?.message
                  ?? (invoice as any).last_payment_error?.message ?? 'Card was declined',
                p_failure_code: (invoice as any).last_payment_error?.code ?? null,
              });
              if (dunErr) logError(dunErr, 'PT_FAILED_INSTALLMENT_DUNNING');
              logStep('PT payment plan installment FAILED', { subId, passIds });
              return successResponse({ pt_payment_plan_failed: true, subId });
            }
          } catch (ptPlanErr) {
            logError(ptPlanErr, 'PT_PAYMENT_PLAN_FAILED');
          }


          const { memberData, subscriptionType, memberError } = await resolveSubscriptionInvoiceMember(
            supabase,
            invoice,
            'id, status, email, first_name, last_name, stripe_subscription_id, annual_fee_subscription_id',
          );

          if (memberError) {
            logError(memberError, "INVOICE_PAYMENT_FAILED_MEMBER_LOOKUP");
          }

          if (memberData) {
            // GUARD: If member is cancelled/expired/suspended, void this invoice and skip arrears mirror
            if (['cancelled', 'expired', 'suspended'].includes(memberData.status)) {
              try {
                await stripe.invoices.voidInvoice(invoice.id);
                logStep("Auto-voided invoice for cancelled member (payment_failed)", { 
                  invoiceId: invoice.id, 
                  memberId: memberData.id, 
                  memberStatus: memberData.status 
                });
                await supabase.from('audit_logs').insert({
                  action: 'invoice_received_for_cancelled_member',
                  entity_type: 'invoice',
                  entity_id: invoice.id,
                  metadata: {
                    member_id: memberData.id,
                    member_status: memberData.status,
                    member_email: memberData.email,
                    stripe_subscription_id: getInvoiceSubscriptionId(invoice),
                    action_taken: 'voided_open',
                    triggered_by: 'invoice.payment_failed',
                  },
                });
              } catch (autoVoidErr) {
                logStep("Warning: failed to auto-void invoice for cancelled member", { 
                  invoiceId: invoice.id, 
                  error: String(autoVoidErr) 
                });
              }
              break;
            }

            // ── Apply pending tier downgrade immediately on failure ──
            // If member has a pending_tier_change (scheduled downgrade), apply it now
            // so the next Stripe retry uses the correct (lower) price.
            try {
              const { data: pendingCheckMember } = await supabase
                .from('members')
                .select('pending_tier_change, membership_type, stripe_subscription_id, stripe_customer_id, gender, billing_type, is_founding_member')
                .eq('id', memberData.id)
                .single();

              if (pendingCheckMember?.pending_tier_change && pendingCheckMember.stripe_subscription_id) {
                const pendingTier = pendingCheckMember.pending_tier_change.toLowerCase().replace(' membership', '');
                logStep("Applying pending tier change on payment failure", { memberId: memberData.id, pendingTier });

                const MEMBERSHIP_PRICES: Record<string, Record<string, Record<string, string | null>>> = {
                  silver: {
                    monthly: { women: 'price_1Sl9llLyZrsSqLhsJhm0MdJi', men: 'price_1Sl9mBLyZrsSqLhsas4CTChz' },
                    annual: { women: 'price_1Sl9x2LyZrsSqLhsYLtI7doB', men: 'price_1Sl9yLLyZrsSqLhsG6NiPqH5' },
                  },
                  gold: {
                    monthly: { women: 'price_1Sl9pvLyZrsSqLhsIWyf2WwX', men: 'price_1Sl9quLyZrsSqLhs6PPn9AeL' },
                    annual: { women: 'price_1SlA0bLyZrsSqLhsOIdyhLo7', men: 'price_1SlA11LyZrsSqLhsfSqUElkE' },
                  },
                  platinum: {
                    monthly: { women: 'price_1Sl9r7LyZrsSqLhs5RBuy2f7', men: 'price_1Sl9roLyZrsSqLhsQCydIccE' },
                    annual: { women: 'price_1SlA1cLyZrsSqLhsAXXQEqVx', men: 'price_1SlA1oLyZrsSqLhstHpodZzv' },
                  },
                  diamond: {
                    monthly: { women: 'price_1Sl9wILyZrsSqLhsLjYqkoqq', men: null },
                    annual: { women: 'price_1SlA1zLyZrsSqLhsbJMZ0za2', men: null },
                  },
                };

                const normalizedGender = (pendingCheckMember.gender?.toLowerCase() === 'male' || pendingCheckMember.gender?.toLowerCase() === 'men') ? 'men' : 'women';
                const billingInterval = pendingCheckMember.billing_type || (pendingCheckMember.is_founding_member ? 'annual' : 'monthly');
                const newPriceId = MEMBERSHIP_PRICES[pendingTier]?.[billingInterval]?.[normalizedGender];

                if (newPriceId) {
                  const currentSub = await stripe.subscriptions.retrieve(pendingCheckMember.stripe_subscription_id);
                  const subItem = currentSub.items.data[0];

                  if (subItem) {
                    const updateItems: any[] = [{ id: subItem.id, price: newPriceId }];

                    // Recalculate processing fee
                    const newBasePrice = await stripe.prices.retrieve(newPriceId);
                    const newBaseAmountCents = newBasePrice.unit_amount || 0;
                    const interval = (newBasePrice.recurring?.interval as 'month' | 'year') || 'month';

                    const processingFeeItem = currentSub.items.data.find((item: any) => {
                      const metadata = item.price?.metadata || {};
                      return metadata.type === 'processing_fee';
                    });

                    let feeItemToUpdate = processingFeeItem;
                    if (!feeItemToUpdate && currentSub.items.data.length > 1) {
                      for (const item of currentSub.items.data) {
                        if (item.id === subItem.id) continue;
                        try {
                          const product = await stripe.products.retrieve(item.price.product as string);
                          if (product.name === 'Processing Fee' || product.metadata?.type === 'processing_fee') {
                            feeItemToUpdate = item;
                            break;
                          }
                        } catch (_e) { /* skip */ }
                      }
                    }

                    if (feeItemToUpdate && newBaseAmountCents > 0) {
                      const newFeePriceId = await getOrCreateRecurringProcessingFeePrice(stripe, newBaseAmountCents, interval);
                      if (newFeePriceId) {
                        updateItems.push({ id: feeItemToUpdate.id, price: newFeePriceId });
                      }
                    }

                    await stripe.subscriptions.update(pendingCheckMember.stripe_subscription_id, {
                      items: updateItems,
                      proration_behavior: 'none',
                      metadata: {
                        ...currentSub.metadata,
                        tier: pendingTier,
                        previous_tier: getTierName(pendingCheckMember.membership_type || 'silver'),
                        tier_changed_at: new Date().toISOString(),
                        tier_changed_by: 'webhook_failure_downgrade',
                      },
                    });

                    const capitalizedTier = pendingTier.charAt(0).toUpperCase() + pendingTier.slice(1);
                    await supabase
                      .from('members')
                      .update({
                        membership_type: capitalizedTier,
                        pending_tier_change: null,
                        pending_tier_change_at: null,
                        pending_tier_change_by: null,
                        updated_at: new Date().toISOString(),
                      })
                      .eq('id', memberData.id);

                    logStep("Pending tier change applied on failure — next retry will use correct price", {
                      memberId: memberData.id,
                      newTier: capitalizedTier,
                      newPriceId,
                    });
                  }
                } else {
                  logStep("Invalid pending tier or price not found for failure downgrade", { pendingTier });
                }
              }
            } catch (pendingTierOnFailureError) {
              logError(pendingTierOnFailureError, "PENDING_TIER_CHANGE_ON_FAILURE");
              // Don't fail the webhook
            }

            // Basil invoices carry no payment_intent / payment error, so the decline
            // details come from the PaymentIntent behind the invoice.
            const failedPayment = await resolveInvoicePaymentDetails(stripe, invoice);
            const paymentIntentId = failedPayment.paymentIntentId;
            const chargeId = failedPayment.chargeId;
            const paymentMethodId = failedPayment.paymentMethodId;
            const paymentMethodType = failedPayment.paymentMethodType;
            const failureCode = failedPayment.failureCode;
            const failureMessage = failedPayment.failureMessage;
            const declineCode = failedPayment.declineCode;

            const declineReasons: Record<string, string> = {
              'generic_decline': 'Card declined',
              'insufficient_funds': 'Insufficient funds',
              'lost_card': 'Lost card',
              'stolen_card': 'Stolen card',
              'expired_card': 'Expired card',
              'incorrect_cvc': 'Incorrect security code',
              'incorrect_number': 'Incorrect card number',
              'processing_error': 'Processing error',
              'reenter_transaction': 'Transaction declined - please try again',
              'restricted_card': 'Card restricted',
              'security_violation': 'Security violation',
              'service_not_allowed': 'Service not allowed',
              'stop_payment_order': 'Stop payment order',
              'testmode_decline': 'Test mode decline',
              'withdrawal_count_limit_exceeded': 'Withdrawal count limit exceeded'
            };
            const declineReason: string | null = declineCode
              ? (declineReasons[declineCode] || declineCode)
              : (failureMessage || (failureCode === 'expired_card' ? 'Expired card' : null) || 'Payment failed');

            // Stripe schedules a retry only when next_payment_attempt is set (Smart
            // Retries / the account's retry schedule decides how many there are).
            const attemptCount = invoice.attempt_count || 0;
            const willRetry = !!invoice.next_payment_attempt;

            // Log failed payment attempt
            const { error: logAttemptError } = await supabase.rpc('log_payment_attempt', {
              p_member_id: memberData.id,
              p_stripe_invoice_id: invoice.id,
              p_stripe_payment_intent_id: paymentIntentId,
              p_stripe_charge_id: chargeId,
              p_stripe_subscription_id: getInvoiceSubscriptionId(invoice) as string,
              p_invoice_number: invoice.number || null,
              p_amount: invoice.amount_due / 100, // Convert from cents
              p_currency: invoice.currency || 'usd',
              p_status: 'failed',
              p_attempt_number: attemptCount,
              p_payment_method_id: paymentMethodId,
              p_payment_method_type: paymentMethodType,
              p_failure_code: failureCode,
              p_failure_message: failureMessage,
              p_decline_code: declineCode,
              p_decline_reason: declineReason,
              p_retry_attempted: willRetry,
              p_next_retry_at: willRetry ? invoice.next_payment_attempt ? new Date(invoice.next_payment_attempt * 1000).toISOString() : null : null,
              p_failed_at: new Date().toISOString(),
              p_metadata: {
                billing_reason: invoice.billing_reason,
                attempt_count: attemptCount,
                next_payment_attempt: invoice.next_payment_attempt,
                card_brand: failedPayment.cardBrand,
                card_last4: failedPayment.cardLast4
              }
            });

            if (logAttemptError) {
              logError(logAttemptError, "INVOICE_PAYMENT_FAILED_LOG");
              console.error("[PAYMENT_TRACKING_DRIFT] log_payment_attempt(failed) failed", logAttemptError);
            }

            // ── Stale failure guard ──
            // Stripe does not deliver events in order, and redelivers ones we failed
            // to handle. A failure notice handled after the invoice was paid (or
            // voided) must not mark the month unpaid, flag the member past due or send
            // "payment failed" emails. Ask Stripe for the invoice's current state; the
            // decline above stays in history and is marked resolved.
            try {
              const currentInvoice = await stripe.invoices.retrieve(invoice.id as string);
              if (currentInvoice.status === 'paid' || currentInvoice.status === 'void') {
                await supabase
                  .from('payment_attempts')
                  .update({
                    resolved_at: new Date().toISOString(),
                    resolution_note: currentInvoice.status === 'paid'
                      ? 'Invoice already paid when this failure was processed'
                      : 'Invoice voided before this failure was processed',
                  })
                  .eq('stripe_invoice_id', invoice.id)
                  .in('status', ['failed', 'requires_action'])
                  .is('resolved_at', null);
                logStep("Stale payment failure ignored: invoice already settled in Stripe", {
                  invoiceId: invoice.id,
                  memberId: memberData.id,
                  invoiceStatus: currentInvoice.status,
                });
                break;
              }
            } catch (staleCheckErr) {
              // If Stripe cannot be reached, fall through: the database guards still
              // stop a paid month from being reopened by this failure.
              logError(staleCheckErr, "STALE_FAILURE_CHECK");
            }

            // ── Upsert billing_arrears ledger: mark this period as unpaid ──
            try {
              // Service dates come from the bill's lines; the invoice header holds the previous period.
              const servicePeriod = invoiceServicePeriod(invoice);
              const periodStart = servicePeriod.start ?? new Date().toISOString().split('T')[0];
              const periodEnd = servicePeriod.end ?? periodStart;

              const { error: arrUpsertErr } = await supabase
                .from('billing_arrears')
                .upsert({
                  member_id: memberData.id,
                  stripe_invoice_id: invoice.id,
                  billing_type: subscriptionType === 'annual_fee' ? 'annual_fee' : 'membership_dues',
                  period_start: periodStart,
                  period_end: periodEnd,
                  amount_due_cents: invoice.amount_due || 0,
                  amount_paid_cents: 0,
                  stripe_subscription_id: getInvoiceSubscriptionId(invoice) as string,
                  stripe_payment_intent_id: paymentIntentId,
                  status: 'unpaid',
                  failure_code: failureCode,
                  failure_message: declineReason || failureMessage,
                  decline_code: declineCode,
                  attempt_count: attemptCount,
                  next_retry_at: willRetry && invoice.next_payment_attempt
                    ? new Date(invoice.next_payment_attempt * 1000).toISOString()
                    : null,
                  updated_at: new Date().toISOString(),
                }, { onConflict: 'member_id,stripe_invoice_id' });

              if (arrUpsertErr) {
                logError(arrUpsertErr, "BILLING_ARREARS_UPSERT_FAILED");
              } else {
                logStep("Billing arrears recorded as unpaid", { memberId: memberData.id, invoiceId: invoice.id });
              }
            } catch (arrErr) {
              logError(arrErr, "BILLING_ARREARS_UPSERT_FAILED");
            }

            // Update member status to past_due for payment failures
            // Apply to 'active' and 'pending_activation' members (not frozen/cancelled/etc)
            const statusesToUpdate = ['active', 'pending_activation'];
            if (statusesToUpdate.includes(memberData.status)) {
              // For pending_activation, we keep the status but log the failure
              // For active members, we move them to past_due
              if (memberData.status === 'active') {
                await applyBillingStatus(supabase, memberData.id, 'past_due', `payment_failed (${subscriptionType}, invoice ${invoice.id})`, event.id);
              } else {
                // For pending_activation, just log that payment failed
                logStep("Payment failed for pending_activation member - keeping status", { 
                  memberId: memberData.id,
                  subscriptionType
                });
              }
            } else {
              logStep("Member status not updated - current status does not allow auto-update", {
                memberId: memberData.id,
                currentStatus: memberData.status,
                subscriptionType
              });
            }

            // Send payment failure email notification to member
            if (memberData.email && (memberData.first_name || memberData.last_name)) {
              try {
                const memberName = memberData.first_name && memberData.last_name 
                  ? `${memberData.first_name} ${memberData.last_name}`
                  : memberData.first_name || memberData.last_name || 'Member';

                // First-time activation failures get a different, welcome-oriented email
                const isActivationFailure =
                  invoice.billing_reason === 'subscription_create' ||
                  memberData.status === 'pending_activation';

                const { error: emailError } = await supabase.functions.invoke('send-email', {
                  body: {
                    type: isActivationFailure ? 'activation_payment_failed' : 'payment_failed',
                    to: memberData.email,
                    data: {
                      name: memberName,
                      duesLabel: subscriptionType === 'annual_fee'
                        ? 'initiation fee'
                        : (memberData as any)?.billing_type === 'annual' || (memberData as any)?.is_founding_member
                          ? 'annual dues'
                          : 'monthly dues',
                      amount: invoice.amount_due / 100, // Convert from cents to dollars
                      failureReason: declineReason || failureMessage || 'Payment processing failed',
                      failureMessage: failureMessage || null,
                      declineReason: declineReason || null,
                      nextRetryAt: invoice.next_payment_attempt ? new Date(invoice.next_payment_attempt * 1000).toISOString() : null,
                      attemptCount: attemptCount,
                    },
                  },
                });

                if (emailError) {
                  logError(emailError, "INVOICE_PAYMENT_FAILED_EMAIL");
                } else {
                  logStep("Payment failure email sent", { memberId: memberData.id, email: memberData.email });
                }
              } catch (emailError) {
                logError(emailError, "INVOICE_PAYMENT_FAILED_EMAIL");
                // Don't fail the webhook if email fails
              }
            } else {
              logStep("Skipping payment failure email - no email or name", { memberId: memberData.id });
            }

            // ── Dunning flow: flip past_due flag, upsert dunning state, send Day 0 ──
            await upsertDunningOnFailure(supabase, {
              member: {
                id: memberData.id,
                email: memberData.email,
                first_name: memberData.first_name,
                last_name: memberData.last_name,
              },
              invoice,
              failureReason: declineReason || failureMessage,
              failureCode,
              subscriptionType,
            });


            // Send admin alert email
            try {
              const memberNameForAdmin = memberData.first_name && memberData.last_name 
                ? `${memberData.first_name} ${memberData.last_name}`
                : memberData.first_name || memberData.last_name || 'Unknown Member';
              
              const isAnnualFeeFailure = subscriptionType === 'annual_fee';
              
              // Determine admin email recipient
              const adminAlertEmail = Deno.env.get('ADMIN_ALERT_EMAIL') || 'hello@stormwellnessclub.com';
              
              const { error: adminEmailError } = await supabase.functions.invoke('send-email', {
                body: {
                  type: 'admin_payment_failed_alert',
                  to: adminAlertEmail,
                  data: {
                    memberName: memberNameForAdmin,
                    memberEmail: memberData.email || '',
                    memberId: memberData.id,
                    amount: invoice.amount_due / 100,
                    failureReason: declineReason || failureMessage || 'Payment processing failed',
                    subscriptionType: isAnnualFeeFailure ? 'Initiation Fee (Annual)' : 'Membership Dues',
                    willRetry: willRetry,
                    nextRetryDate: invoice.next_payment_attempt ? new Date(invoice.next_payment_attempt * 1000).toISOString() : null,
                  },
                },
              });

              if (adminEmailError) {
                logError(adminEmailError, "INVOICE_PAYMENT_FAILED_ADMIN_ALERT");
              } else {
                logStep("Admin payment failure alert sent", { memberId: memberData.id, adminEmail: adminAlertEmail });
              }
            } catch (adminAlertError) {
              logError(adminAlertError, "INVOICE_PAYMENT_FAILED_ADMIN_ALERT");
              // Don't fail the webhook if admin alert fails
            }
          } else {
            logStep("Member not found for failed invoice", { subscriptionId: getInvoiceSubscriptionId(invoice) });
          }
        } catch (invoiceError) {
          logError(invoiceError, "INVOICE_PAYMENT_FAILED");
          return errorResponse(invoiceError, "INVOICE_PAYMENT_FAILED");
        }
        break;
      }

      case 'invoice.payment_action_required': {
        try {
          const invoice = event.data.object as Stripe.Invoice;
          logStep("Payment action required", { 
            invoiceId: invoice.id, 
            customerId: invoice.customer,
            subscriptionId: getInvoiceSubscriptionId(invoice)
          });

          // Only process subscription invoices
          if (!getInvoiceSubscriptionId(invoice)) {
            logStep("Skipping non-subscription invoice", { invoiceId: invoice.id });
            break;
          }

          const { memberData, subscriptionType, memberError } = await resolveSubscriptionInvoiceMember(
            supabase,
            invoice,
            'id, email, first_name, last_name, stripe_subscription_id, annual_fee_subscription_id',
          );

          if (memberError) {
            logError(memberError, "INVOICE_PAYMENT_ACTION_REQUIRED_MEMBER_LOOKUP");
          } else if (memberData) {
            const paymentIntentId = await resolveInvoicePaymentIntentId(stripe, invoice);
            let paymentIntentClientSecret: string | null = null;
            if (paymentIntentId) {
              try {
                const actionPi = await stripe.paymentIntents.retrieve(paymentIntentId);
                paymentIntentClientSecret = actionPi.client_secret ?? null;
              } catch (_e) { /* client secret is optional */ }
            }

            // Log payment attempt requiring action
            const { error: logAttemptError } = await supabase.rpc('log_payment_attempt', {
              p_member_id: memberData.id,
              p_stripe_invoice_id: invoice.id,
              p_stripe_payment_intent_id: paymentIntentId,
              p_stripe_subscription_id: getInvoiceSubscriptionId(invoice) as string,
              p_invoice_number: invoice.number || null,
              p_amount: invoice.amount_due / 100,
              p_currency: invoice.currency || 'usd',
              p_status: 'requires_action',
              p_attempt_number: invoice.attempt_count || 1,
              p_metadata: {
                charge_type: subscriptionType,
                billing_reason: invoice.billing_reason,
                payment_intent_client_secret: paymentIntentClientSecret
              }
            });

            if (logAttemptError) {
              logError(logAttemptError, "INVOICE_PAYMENT_ACTION_REQUIRED_LOG");
              console.error("[PAYMENT_TRACKING_DRIFT] log_payment_attempt(requires_action) failed", logAttemptError);
            }

            // ── Dunning flow: treat requires_action like a failure for past-due handling ──
            await upsertDunningOnFailure(supabase, {
              member: {
                id: memberData.id,
                email: memberData.email,
                first_name: memberData.first_name,
                last_name: memberData.last_name,
              },
              invoice,
              failureReason: 'card requires authentication',
              failureCode: 'authentication_required',
              subscriptionType,
            });
          }

        } catch (invoiceError) {
          logError(invoiceError, "INVOICE_PAYMENT_ACTION_REQUIRED");
          return errorResponse(invoiceError, "INVOICE_PAYMENT_ACTION_REQUIRED");
        }
        break;
      }

      case 'setup_intent.succeeded': {
        try {
          const setupIntent = event.data.object as Stripe.SetupIntent;
          const customerId = setupIntent.customer as string;
          const paymentMethodId = setupIntent.payment_method as string;
          const metadata = setupIntent.metadata || {};

          logStep("SetupIntent succeeded", { 
            setupIntentId: setupIntent.id, 
            customerId, 
            paymentMethodId,
            type: metadata.type || 'unknown'
          });

          // Fetch card details from Stripe
          let cardBrand: string | null = null;
          let cardLast4: string | null = null;
          let cardExpMonth: number | null = null;
          let cardExpYear: number | null = null;

          if (paymentMethodId) {
            try {
              const paymentMethod = await stripe.paymentMethods.retrieve(paymentMethodId);
              if (paymentMethod.card) {
                cardBrand = paymentMethod.card.brand || null;
                cardLast4 = paymentMethod.card.last4 || null;
                cardExpMonth = paymentMethod.card.exp_month || null;
                cardExpYear = paymentMethod.card.exp_year || null;
              }
              logStep("Retrieved card details", { cardBrand, cardLast4, cardExpMonth, cardExpYear });
            } catch (pmError) {
              logError(pmError, "SETUP_INTENT_FETCH_PAYMENT_METHOD");
              // Continue without card details - they can be fetched later
            }
          }

          // Sync to members table if this customer has a member record
          if (customerId) {
            const { data: memberData, error: memberError } = await supabase
              .from('members')
              .select('id, stripe_customer_id')
              .eq('stripe_customer_id', customerId)
              .maybeSingle();

            if (memberError) {
              logError(memberError, "SETUP_INTENT_MEMBER_LOOKUP");
            } else if (memberData) {
              // Update member with card details
              const { error: memberCardError } = await supabase
                .from('members')
                .update({
                  card_brand: cardBrand,
                  card_last4: cardLast4,
                  card_exp_month: cardExpMonth,
                  card_exp_year: cardExpYear,
                })
                .eq('id', memberData.id);

              if (memberCardError) {
                logError(memberCardError, "SETUP_INTENT_MEMBER_CARD_UPDATE");
              } else {
                logStep("Member card details updated", { memberId: memberData.id, cardBrand, cardLast4 });
              }

              // Log payment method update to audit table
              try {
                const { error: pmLogError } = await supabase
                  .from('payment_method_updates')
                  .insert({
                    member_id: memberData.id,
                    payment_method_id: paymentMethodId,
                    event_type: 'card_added',
                    card_brand: cardBrand,
                    card_last4: cardLast4,
                    card_exp_month: cardExpMonth,
                    card_exp_year: cardExpYear,
                    is_default: false,
                  });

                if (pmLogError) {
                  logError(pmLogError, "SETUP_INTENT_LOG_PAYMENT_METHOD");
                } else {
                  logStep("Payment method update logged", { memberId: memberData.id, paymentMethodId });
                }
              } catch (logErr) {
                logError(logErr, "SETUP_INTENT_LOG_PAYMENT_METHOD");
              }
            }
          }

          // Sync to non_member_profiles if this customer belongs to a non-member
          if (customerId) {
            try {
              const { data: nmProfile } = await supabase
                .from('non_member_profiles')
                .select('id, user_id')
                .eq('stripe_customer_id', customerId)
                .maybeSingle();

              if (nmProfile) {
                const { error: nmUpdateError } = await supabase
                  .from('non_member_profiles')
                  .update({
                    card_brand: cardBrand,
                    card_last4: cardLast4,
                    card_exp_month: cardExpMonth,
                    card_exp_year: cardExpYear,
                  })
                  .eq('id', nmProfile.id);

                if (nmUpdateError) {
                  logError(nmUpdateError, "SETUP_INTENT_NONMEMBER_CARD_UPDATE");
                } else {
                  logStep("Non-member card details updated", { userId: nmProfile.user_id, cardBrand, cardLast4 });
                }

                // Make the new card the customer default so future charges work
                if (paymentMethodId) {
                  try {
                    await stripe.customers.update(customerId, {
                      invoice_settings: { default_payment_method: paymentMethodId },
                    });
                  } catch (defErr) {
                    logError(defErr, "SETUP_INTENT_NONMEMBER_SET_DEFAULT");
                  }
                }

                // Mark any open card-setup attempt as completed
                try {
                  await supabase
                    .from('card_setup_attempts')
                    .update({ status: 'succeeded', completed_at: new Date().toISOString(), card_brand: cardBrand, card_last4: cardLast4 })
                    .eq('stripe_customer_id', customerId)
                    .eq('status', 'initiated');
                } catch (attemptErr) {
                  logError(attemptErr, "SETUP_INTENT_NONMEMBER_ATTEMPT_UPDATE");
                }
              }
            } catch (nmErr) {
              logError(nmErr, "SETUP_INTENT_NONMEMBER_SYNC");
            }
          }



          // A card saved from a personal-training card reminder becomes the card the plan collects from.
          if (metadata.type === 'pt_card_on_file' && metadata.card_link_request_id && customerId && paymentMethodId) {
            try {
              const { data: linkReq } = await supabase
                .from('card_link_requests')
                .select('id, pass_id, stripe_customer_id, recipient_name')
                .eq('id', metadata.card_link_request_id)
                .maybeSingle();
              // Only the Stripe record the reminder was made for; anything else is ignored.
              if (linkReq && linkReq.stripe_customer_id === customerId) {
                await stripe.customers.update(customerId, {
                  invoice_settings: { default_payment_method: paymentMethodId },
                });
                if (linkReq.pass_id) {
                  const { error: instErr } = await supabase
                    .from('pt_payment_plan_installments')
                    .update({ payment_method_id: paymentMethodId, payment_method_brand: cardBrand, payment_method_last4: cardLast4 })
                    .eq('pass_id', linkReq.pass_id)
                    .in('status', ['scheduled', 'pending', 'failed', 'past_due']);
                  if (instErr) throw new Error(instErr.message);
                }
                const { data: finished } = await supabase
                  .from('card_link_requests')
                  .update({ completed_at: new Date().toISOString(), payment_method_id: paymentMethodId })
                  .eq('id', linkReq.id)
                  .is('completed_at', null)
                  .select('id');
                if (finished?.length) {
                  await supabase.from('founder_private_items').insert({
                    kind: 'task',
                    title: `${linkReq.recipient_name} saved a card for personal training payments`,
                    note: cardLast4 ? `${cardBrand ?? 'Card'} ending ${cardLast4}. Her training payments will now collect from this card.` : null,
                    item_date: new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Detroit' }).format(new Date()),
                  });
                }
                logStep("PT card reminder completed", { requestId: linkReq.id, cardLast4 });
              }
            } catch (ptCardErr) {
              logError(ptCardErr, "SETUP_INTENT_PT_CARD_LINK");
            }
          }

          // Sync to membership_applications if this is an application setup
          if (metadata.type === 'application_card_setup' || metadata.type === 'admin_card_setup') {
            const applicantEmail = metadata.applicant_email || metadata.email;

            if (customerId) {
              const cardPayload = {
                stripe_customer_id: customerId,
                payment_info_provided: true,
                card_brand: cardBrand,
                card_last4: cardLast4,
                card_exp_month: cardExpMonth,
                card_exp_year: cardExpYear,
              };

              // Match case-insensitively on email (applicants type mixed case),
              // and fall back to the Stripe customer id so the card metadata
              // always lands on the application row.
              let matched = 0;
              if (applicantEmail) {
                const { data: byEmail, error: emailErr } = await supabase
                  .from('membership_applications')
                  .update(cardPayload)
                  .ilike('email', applicantEmail)
                  .select('id');
                if (emailErr) logError(emailErr, "SETUP_INTENT_APPLICATION_UPDATE");
                matched = byEmail?.length ?? 0;
              }

              if (matched === 0) {
                const { data: byCustomer, error: custErr } = await supabase
                  .from('membership_applications')
                  .update(cardPayload)
                  .eq('stripe_customer_id', customerId)
                  .select('id');
                if (custErr) logError(custErr, "SETUP_INTENT_APPLICATION_UPDATE_BY_CUSTOMER");
                matched = byCustomer?.length ?? 0;
              }

              logStep("Application card sync", {
                email: applicantEmail,
                customerId,
                cardBrand,
                cardLast4,
                rowsMatched: matched,
              });
            }
          }


          // If metadata has member_id, ensure member record is synced with card details
          if (metadata.member_id && customerId) {
            const { error: memberSyncError } = await supabase
              .from('members')
              .update({ 
                stripe_customer_id: customerId,
                card_brand: cardBrand,
                card_last4: cardLast4,
                card_exp_month: cardExpMonth,
                card_exp_year: cardExpYear,
              })
              .eq('id', metadata.member_id);

            if (memberSyncError) {
              logError(memberSyncError, "SETUP_INTENT_MEMBER_SYNC");
            } else {
              logStep("Member stripe_customer_id and card details synced", { 
                memberId: metadata.member_id, 
                customerId,
                cardBrand,
                cardLast4
              });
            }
          }

          // Update card_setup_attempts to succeeded (audit trail)
          try {
            await supabase
              .from('card_setup_attempts')
              .update({
                status: 'succeeded',
                completed_at: new Date().toISOString(),
                card_brand: cardBrand,
                card_last4: cardLast4,
              })
              .eq('stripe_setup_intent', setupIntent.id);
            logStep("Updated card_setup_attempt to succeeded", { setupIntentId: setupIntent.id });
          } catch (auditErr) {
            logError(auditErr, "SETUP_INTENT_AUDIT_UPDATE");
          }

        } catch (setupError) {
          logError(setupError, "SETUP_INTENT_SUCCEEDED");
          return errorResponse(setupError, "SETUP_INTENT_SUCCEEDED");
        }
        break;
      }

      case 'setup_intent.setup_failed': {
        // Handle card setup failures (declines)
        try {
          const setupIntent = event.data.object as Stripe.SetupIntent;
          const customerId = setupIntent.customer as string;
          const lastError = setupIntent.last_setup_error;

          const declineCode = lastError?.decline_code || lastError?.code || null;
          const declineMessage = lastError?.message || 'Card setup failed';

          logStep("SetupIntent failed", { 
            setupIntentId: setupIntent.id, 
            customerId, 
            declineCode,
            declineMessage,
          });

          // Update card_setup_attempts to failed
          try {
            const { data: existingAttempt } = await supabase
              .from('card_setup_attempts')
              .select('id')
              .eq('stripe_setup_intent', setupIntent.id)
              .maybeSingle();

            if (existingAttempt) {
              await supabase
                .from('card_setup_attempts')
                .update({
                  status: 'failed',
                  completed_at: new Date().toISOString(),
                  decline_code: declineCode,
                  decline_message: declineMessage,
                })
                .eq('id', existingAttempt.id);
              
              logStep("Updated card_setup_attempt to failed", { 
                id: existingAttempt.id, 
                declineCode 
              });
            } else {
              // Insert new record if not found (shouldn't happen but safety net)
              await supabase.from('card_setup_attempts').insert({
                stripe_customer_id: customerId || 'unknown',
                stripe_setup_intent: setupIntent.id,
                source: 'unknown', // We don't have context here
                status: 'failed',
                completed_at: new Date().toISOString(),
                decline_code: declineCode,
                decline_message: declineMessage,
                metadata: { logged_from: 'webhook' },
              });
              logStep("Inserted card_setup_attempt as failed (webhook)", { 
                setupIntentId: setupIntent.id 
              });
            }
          } catch (auditErr) {
            logError(auditErr, "SETUP_INTENT_FAILED_AUDIT");
          }

        } catch (setupFailedError) {
          logError(setupFailedError, "SETUP_INTENT_FAILED");
          return errorResponse(setupFailedError, "SETUP_INTENT_FAILED");
        }
        break;
      }

      case 'invoice.created': {
        // Add processing fee to draft invoices for recurring subscriptions
        try {
          const invoice = event.data.object as Stripe.Invoice;
          
          // Only process draft invoices (before finalization) for subscriptions
          if (invoice.status !== 'draft' || !getInvoiceSubscriptionId(invoice)) {
            logStep("Skipping invoice.created - not a draft subscription invoice", { 
              invoiceId: invoice.id, 
              status: invoice.status,
              hasSubscription: !!getInvoiceSubscriptionId(invoice) 
            });
            break;
          }

          // GUARD: If this invoice is for a cancelled/expired member, void it immediately
          // and skip all further processing (no fee, no arrears mirror).
          try {
            const customerId = invoice.customer as string | null;
            if (customerId) {
              const { data: cancelledMember } = await supabase
                .from('members')
                .select('id, status, email')
                .eq('stripe_customer_id', customerId)
                .in('status', ['cancelled', 'expired', 'suspended'])
                .maybeSingle();

              if (cancelledMember) {
                try {
                  await stripe.invoices.del(invoice.id); // draft → delete
                  logStep("Auto-deleted draft invoice for cancelled member", { 
                    invoiceId: invoice.id, 
                    memberId: cancelledMember.id, 
                    memberStatus: cancelledMember.status 
                  });
                  await supabase.from('audit_logs').insert({
                    action: 'invoice_received_for_cancelled_member',
                    entity_type: 'invoice',
                    entity_id: invoice.id,
                    metadata: {
                      member_id: cancelledMember.id,
                      member_status: cancelledMember.status,
                      member_email: cancelledMember.email,
                      stripe_customer_id: customerId,
                      stripe_subscription_id: getInvoiceSubscriptionId(invoice),
                      action_taken: 'deleted_draft',
                    },
                  });
                } catch (autoVoidErr) {
                  logStep("Warning: failed to auto-delete draft invoice for cancelled member", { 
                    invoiceId: invoice.id, 
                    error: String(autoVoidErr) 
                  });
                }
                break; // do not add fee
              }
            }
          } catch (guardErr) {
            logStep("Warning: cancelled-member guard failed", { error: String(guardErr) });
            // fall through to normal processing
          }

          // Don't add fee if there's already a processing fee line item
          const existingFeeItem = invoice.lines?.data?.find(
            (line: any) => line.description?.toLowerCase().includes('processing fee')
          );
          if (existingFeeItem) {
            logStep("Processing fee already exists on invoice", { invoiceId: invoice.id });
            break;
          }

          const subtotalCents = invoice.subtotal || 0;
          if (subtotalCents <= 0) {
            logStep("Invoice subtotal is zero - skipping fee", { invoiceId: invoice.id });
            break;
          }

          // Calculate processing fee: total = ceil((base + 30) / 0.971), fee = total - base
          const totalCents = Math.ceil((subtotalCents + 30) / 0.971);
          const feeCents = totalCents - subtotalCents;

          if (feeCents <= 0) {
            logStep("Calculated fee is zero - skipping", { invoiceId: invoice.id, subtotalCents });
            break;
          }

          // Add processing fee as an invoice item
          await stripe.invoiceItems.create({
            customer: invoice.customer as string,
            invoice: invoice.id,
            amount: feeCents,
            currency: 'usd',
            description: 'Processing Fee',
          });

          logStep("Processing fee added to invoice", { 
            invoiceId: invoice.id, 
            subtotalCents, 
            feeCents,
            totalCents
          });
        } catch (invoiceCreatedError) {
          logError(invoiceCreatedError, "INVOICE_CREATED_PROCESSING_FEE");
          // Don't fail - fee is nice-to-have, shouldn't block invoice
        }
        break;
      }

      case 'charge.dispute.created':
      case 'charge.dispute.updated':
      case 'charge.dispute.closed': {
        try {
          const dispute = event.data.object as Stripe.Dispute;
          const chargeId = typeof dispute.charge === 'string' ? dispute.charge : dispute.charge?.id;
          if (!chargeId) {
            logStep('Dispute event missing charge id', { eventId: event.id, disputeId: dispute.id });
            break;
          }

          // Find the matching payment_attempts row
          const { data: attempt, error: attemptErr } = await supabase
            .from('payment_attempts')
            .select('id, member_id, stripe_invoice_id, stripe_subscription_id, amount, metadata')
            .eq('stripe_charge_id', chargeId)
            .maybeSingle();

          if (attemptErr) logError(attemptErr, 'DISPUTE_LOOKUP_ATTEMPT');

          const isClosed = event.type === 'charge.dispute.closed';
          const isCreated = event.type === 'charge.dispute.created';
          const disputeStatus = dispute.status; // needs_response | under_review | won | lost | warning_needs_response | warning_under_review | warning_closed | charge_refunded
          const lostOrRefunded = disputeStatus === 'lost' || disputeStatus === 'charge_refunded';

          // A gift card bought with the disputed payment cannot be spent while the dispute is
          // open or after it is lost; it is released again if the club wins.
          try {
            const disputedPi = typeof dispute.payment_intent === 'string' ? dispute.payment_intent : dispute.payment_intent?.id;
            if (disputedPi) {
              const held = await syncGiftCardDispute(supabase, disputedPi, disputeStatus);
              if (held) logStep('Gift cards updated for dispute', { disputeId: dispute.id, status: disputeStatus, cards: held });
            }
          } catch (giftErr) {
            logError(giftErr, 'DISPUTE_GIFT_CARD_HOLD');
          }

          if (attempt) {
            const updates: Record<string, unknown> = {
              dispute_id: dispute.id,
              dispute_status: disputeStatus,
              dispute_reason: dispute.reason,
            };
            if (isCreated) updates.disputed_at = new Date(dispute.created * 1000).toISOString();
            if (isClosed && disputeStatus === 'won') {
              // Dispute won — re-resolve any prior reopen flag
              updates.disputed_at = null;
            }

            const { error: updErr } = await supabase
              .from('payment_attempts')
              .update(updates)
              .eq('id', attempt.id);
            if (updErr) logError(updErr, 'DISPUTE_UPDATE_ATTEMPT');

            // Membership-related (had a subscription or invoice tied to membership): reopen arrears
            const isMembershipCharge = !!attempt.stripe_subscription_id || !!attempt.stripe_invoice_id;
            if (isMembershipCharge && attempt.stripe_invoice_id) {
              if ((isCreated || (isClosed && lostOrRefunded)) && attempt.member_id) {
                const { error: arrearsErr } = await supabase
                  .from('billing_arrears')
                  .update({
                    status: 'unpaid',
                    paid_at: null,
                    reopened_reason: 'disputed_charge',
                    reopened_at: new Date().toISOString(),
                    failure_message: `Disputed (${dispute.reason}) — status: ${disputeStatus}`,
                  })
                  .eq('member_id', attempt.member_id)
                  .eq('stripe_invoice_id', attempt.stripe_invoice_id);
                if (arrearsErr) logError(arrearsErr, 'DISPUTE_REOPEN_ARREARS');
              } else if (isClosed && disputeStatus === 'won' && attempt.member_id) {
                // Won dispute — clear the reopen flag if it was set by this dispute
                const { error: arrearsErr } = await supabase
                  .from('billing_arrears')
                  .update({
                    reopened_reason: null,
                    reopened_at: null,
                  })
                  .eq('member_id', attempt.member_id)
                  .eq('stripe_invoice_id', attempt.stripe_invoice_id)
                  .eq('reopened_reason', 'disputed_charge');
                if (arrearsErr) logError(arrearsErr, 'DISPUTE_CLEAR_ARREARS');
              }
            }
          } else {
            logStep('Dispute event — no matching payment_attempts row', { chargeId, disputeId: dispute.id });
          }

          logStep(`Dispute ${event.type} processed`, { disputeId: dispute.id, status: disputeStatus });
        } catch (disputeErr) {
          logError(disputeErr, 'DISPUTE_HANDLER');
        }
        break;
      }

      case 'invoice.finalized': {
        // Mirror every newly finalized subscription invoice into billing_arrears so
        // monthly cycles appear the moment Stripe bills them — no waiting for the
        // first decline or a manual admin sync.
        try {
          const invoice = event.data.object as Stripe.Invoice;
          const subscriptionId = getInvoiceSubscriptionId(invoice);
          if (!subscriptionId) {
            logStep('invoice.finalized: skipping non-subscription invoice', { invoiceId: invoice.id });
            break;
          }

          const { memberData, subscriptionType, memberError } = await resolveSubscriptionInvoiceMember(
            supabase,
            invoice,
            'id, status, stripe_subscription_id, annual_fee_subscription_id',
          );

          if (memberError) {
            logError(memberError, 'INVOICE_FINALIZED_MEMBER_LOOKUP');
          }
          if (!memberData) {
            logStep('invoice.finalized: no member matched', { invoiceId: invoice.id, subscriptionId });
            break;
          }

          // Skip mirror for terminated members; the cancelled-member guards elsewhere
          // void/delete the invoice instead.
          if (['cancelled', 'expired', 'suspended'].includes(memberData.status)) {
            logStep('invoice.finalized: skipping arrears mirror for terminated member', {
              memberId: memberData.id,
              memberStatus: memberData.status,
            });
            break;
          }

          const amountDueCents = invoice.amount_due || 0;
          const amountPaidCents = invoice.amount_paid || 0;
          let arrearsStatus: 'paid' | 'partial' | 'unpaid' = 'unpaid';
          if (invoice.status === 'paid' || amountPaidCents >= amountDueCents) {
            arrearsStatus = 'paid';
          } else if (amountPaidCents > 0) {
            arrearsStatus = 'partial';
          }

          // Service dates come from the bill's lines; the invoice header holds the previous period.
          const finalizedPeriod = invoiceServicePeriod(invoice);
          const periodStart = finalizedPeriod.start
            ?? new Date(invoice.created * 1000).toISOString().split('T')[0];
          const periodEnd = finalizedPeriod.end ?? periodStart;

          const { error: arrErr } = await supabase
            .from('billing_arrears')
            .upsert({
              member_id: memberData.id,
              stripe_invoice_id: invoice.id,
              billing_type: subscriptionType,
              period_start: periodStart,
              period_end: periodEnd,
              amount_due_cents: amountDueCents,
              amount_paid_cents: amountPaidCents,
              stripe_subscription_id: subscriptionId,
              status: arrearsStatus,
              attempt_count: invoice.attempt_count || 0,
              next_retry_at: invoice.next_payment_attempt
                ? new Date(invoice.next_payment_attempt * 1000).toISOString()
                : null,
              updated_at: new Date().toISOString(),
            }, { onConflict: 'member_id,stripe_invoice_id' });

          if (arrErr) {
            logError(arrErr, 'BILLING_ARREARS_UPSERT_FINALIZED');
          } else {
            logStep('Billing arrears mirrored from invoice.finalized', {
              memberId: memberData.id,
              invoiceId: invoice.id,
              subscriptionType,
              status: arrearsStatus,
              amountDueCents,
            });
          }
        } catch (finalizedErr) {
          logError(finalizedErr, 'INVOICE_FINALIZED');
        }
        break;
      }

      case 'payment_intent.processing': {
        // Bank (ACH) dues payment is clearing: mark the matching open dues row
        // as 'processing' so the member isn't shown as unpaid / blocked.
        try {
          const pi = event.data.object as Stripe.PaymentIntent;
          const customerId = typeof pi.customer === 'string' ? pi.customer : pi.customer?.id;
          if (customerId) {
            const { data: member } = await supabase.from('members').select('id').eq('stripe_customer_id', customerId).maybeSingle();
            if (member?.id) {
              const { data: rows } = await supabase.from('billing_arrears')
                .select('id').eq('member_id', member.id).in('status', ['unpaid', 'partial'])
                .eq('amount_due_cents', pi.amount).order('period_start', { ascending: false }).limit(1);
              if (rows && rows.length) {
                await supabase.from('billing_arrears')
                  .update({ status: 'processing', stripe_payment_intent_id: pi.id, updated_at: new Date().toISOString() })
                  .eq('id', rows[0].id);
                logStep('Dues bank payment clearing', { memberId: member.id, piId: pi.id });
              }
            }
          }
        } catch (e) {
          logError(e, 'PAYMENT_INTENT_PROCESSING');
        }
        break;
      }

      case 'payment_intent.payment_failed': {
        try {
          const pi = event.data.object as Stripe.PaymentIntent;
          const md = pi.metadata || {};
          // A clearing bank payment that bounced goes back to unpaid
          await supabase.from('billing_arrears')
            .update({ status: 'unpaid', failure_message: pi.last_payment_error?.message ?? 'Bank payment failed', updated_at: new Date().toISOString() })
            .eq('stripe_payment_intent_id', pi.id).eq('status', 'processing');
          if (md.ledger === 'manual_charges') {
            await finalizeManualChargeFromIntent({ supabase, stripe, paymentIntent: pi, outcome: 'failed', log: logStep });
          }
          if (md.event_invoice_id) {
            await handleEventInvoicePaymentFailed(supabase, {
              invoiceId: md.event_invoice_id,
              paymentIntentId: pi.id,
              reason: pi.last_payment_error?.message ?? null,
            });
            logStep('Event invoice payment_failed recorded', { invoiceId: md.event_invoice_id, piId: pi.id });
          }
        } catch (e) {
          logError(e, 'EVENT_INVOICE_PAYMENT_FAILED');
        }
        break;
      }

      case 'charge.refunded': {
        const charge = event.data.object as Stripe.Charge;
        try {
          const synced = await syncChargeRefund(supabase, charge, new Date(event.created * 1000).toISOString());
          logStep('Refund copied to payment records', { chargeId: charge.id, ...synced });
        } catch (e) {
          // The nightly reconciliation reads recent refunds again.
          logError(e, 'REFUND_SYNC');
        }
        try {
          const piId = typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent?.id;
          if (piId) {
            const { data: matchedInvoice } = await supabase
              .from('event_invoices')
              .select('id')
              .eq('stripe_payment_intent_id', piId)
              .maybeSingle();
            if (matchedInvoice) {
              const refunds = charge.refunds?.data ?? [];
              const latestRefund = refunds[refunds.length - 1];
              if (latestRefund) {
                await handleEventInvoiceRefund(supabase, {
                  invoiceId: matchedInvoice.id,
                  paymentIntentId: piId,
                  refundId: latestRefund.id,
                  amountCents: latestRefund.amount,
                  occurredAt: new Date((latestRefund.created || Math.floor(Date.now() / 1000)) * 1000).toISOString(),
                });
                logStep('Event invoice refund recorded from charge.refunded', { invoiceId: matchedInvoice.id, refundId: latestRefund.id });
              }
            }
          }
        } catch (e) {
          logError(e, 'EVENT_INVOICE_CHARGE_REFUNDED');
        }
        break;
      }

      case 'refund.created':
      case 'refund.updated': {
        try {
          const refund = event.data.object as Stripe.Refund;
          const piId = typeof refund.payment_intent === 'string' ? refund.payment_intent : refund.payment_intent?.id;
          if (piId && refund.status === 'succeeded') {
            const { data: matchedInvoice } = await supabase
              .from('event_invoices')
              .select('id')
              .eq('stripe_payment_intent_id', piId)
              .maybeSingle();
            if (matchedInvoice) {
              await handleEventInvoiceRefund(supabase, {
                invoiceId: matchedInvoice.id,
                paymentIntentId: piId,
                refundId: refund.id,
                amountCents: refund.amount,
                occurredAt: new Date((refund.created || Math.floor(Date.now() / 1000)) * 1000).toISOString(),
              });
              logStep('Event invoice refund recorded from refund event', { invoiceId: matchedInvoice.id, refundId: refund.id });
            }
          }
        } catch (e) {
          logError(e, 'EVENT_INVOICE_REFUND_EVENT');
        }
        break;
      }

      default:
        logStep(`Unhandled event type: ${event.type}`, { eventId: event.id });
    }

    return successResponse({ eventId: event.id, eventType: event.type });
    };

    try {
      const response = await handleEvent();
      await finalizeEvent('success');
      return response;
    } catch (handlerError: unknown) {
      // An uncaught handler error means the event was NOT fully handled. Record it
      // and answer 500 so Stripe redelivers (the 'failed' row lets the retry through).
      const message = handlerError instanceof Error ? handlerError.message : String(handlerError);
      logError(handlerError, "WEBHOOK_HANDLER_UNCAUGHT");
      await finalizeEvent('failed', message);
      return new Response(JSON.stringify({
        received: false,
        error: message,
        eventId: event.id,
        timestamp: new Date().toISOString(),
      }), {
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        status: 500,
      });
    }
  } catch (error: unknown) {
    // Catch-all for unexpected errors before an event could be handled. Answer 500
    // so Stripe retries instead of the event being lost.
    logError(error, "WEBHOOK_HANDLER");
    return new Response(JSON.stringify({
      received: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      timestamp: new Date().toISOString(),
    }), {
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      status: 500,
    });
  }
});

/**
 * Older PT plans saved the Stripe subscription *schedule* id on the package and
 * its installment rows. Every reconcile RPC matches on the real subscription id,
 * so paid months stayed "Upcoming". Move those rows to the real id first.
 */
async function rebindScheduleToSubscription(supabase: any, sub: any) {
  const scheduleId = typeof sub.schedule === 'string' ? sub.schedule : sub.schedule?.id;
  if (!scheduleId || !sub.id) return;
  const a = await supabase.from('pt_payment_plan_installments')
    .update({ stripe_subscription_id: sub.id }).eq('stripe_subscription_id', scheduleId);
  const b = await supabase.from('pt_passes')
    .update({ stripe_subscription_id: sub.id }).eq('stripe_subscription_id', scheduleId);
  if (a.error || b.error) console.error('PT schedule rebind failed', a.error ?? b.error);
}
