// Shared helpers for reading Stripe invoices across API versions.
//
// Stripe API version 2025-08-27.basil removed `invoice.subscription` and
// `invoice.lines.data[].price`. The subscription now lives on
// `invoice.parent.subscription_details.subscription` (with a per-line fallback),
// and the price lives on `line.pricing.price_details.price`.
//
// Reading only the legacy shape silently turns every subscription invoice into a
// "non-subscription" invoice, which is what stalled the billing ledger.

// deno-lint-ignore no-explicit-any
type AnyInvoice = any;

export function getInvoiceSubscriptionId(invoice: AnyInvoice): string | null {
  if (!invoice) return null;

  const direct = invoice.subscription;
  const fromDirect = typeof direct === "string" ? direct : direct?.id ?? null;
  if (fromDirect) return fromDirect;

  const parentSub = invoice.parent?.subscription_details?.subscription;
  const fromParent = typeof parentSub === "string" ? parentSub : parentSub?.id ?? null;
  if (fromParent) return fromParent;

  for (const line of invoice.lines?.data ?? []) {
    const lineSub = line?.parent?.subscription_item_details?.subscription;
    const fromLine = typeof lineSub === "string" ? lineSub : lineSub?.id ?? null;
    if (fromLine) return fromLine;
  }

  return null;
}

export function getInvoiceCustomerId(invoice: AnyInvoice): string | null {
  const customer = invoice?.customer;
  return typeof customer === "string" ? customer : customer?.id ?? null;
}

// deno-lint-ignore no-explicit-any
export function getLinePriceId(line: any): string | null {
  const legacy = line?.price?.id ?? (typeof line?.price === "string" ? line.price : null);
  if (legacy) return legacy;
  const modern = line?.pricing?.price_details?.price;
  return typeof modern === "string" ? modern : modern?.id ?? null;
}

export function getInvoicePriceIds(invoice: AnyInvoice): string[] {
  return (invoice?.lines?.data ?? [])
    .map((line: unknown) => getLinePriceId(line))
    .filter((id: string | null): id is string => !!id);
}

const ANNUAL_FEE_PRICE_IDS = new Set([
  "price_1SlA2BLyZrsSqLhs8VX17F0C", // Women
  "price_1SlA2RLyZrsSqLhsK3XQuANN", // Men
]);
const KIDS_CARE_PRICE_IDS = new Set(["price_1TCEyxLyZrsSqLhsHLRDNixO"]);

export function isAnnualFeeInvoice(invoice: AnyInvoice): boolean {
  return getInvoicePriceIds(invoice).some((id) => ANNUAL_FEE_PRICE_IDS.has(id));
}

/** Kids Care passes bought before Nov 2026 renew as their own subscription: never membership dues. */
export function isKidsCareInvoice(invoice: AnyInvoice): boolean {
  return getInvoicePriceIds(invoice).some((id) => KIDS_CARE_PRICE_IDS.has(id));
}

/**
 * The PaymentIntent behind an invoice. Basil replaced `invoice.payment_intent`
 * with `invoice.payments`, and rejects `expand: ["latest_invoice.payment_intent"]`.
 * A paid payment wins over earlier failed ones.
 */
export function getInvoicePaymentIntentId(invoice: AnyInvoice): string | null {
  const direct = invoice?.payment_intent;
  if (direct) return typeof direct === "string" ? direct : direct.id ?? null;
  const payments = invoice?.payments?.data ?? [];
  // deno-lint-ignore no-explicit-any
  for (const p of [...payments.filter((x: any) => x?.status === "paid"), ...payments]) {
    const pi = p?.payment?.payment_intent;
    if (pi) return typeof pi === "string" ? pi : pi.id ?? null;
  }
  return null;
}

// deno-lint-ignore no-explicit-any
export async function resolveInvoicePaymentIntentId(stripe: any, invoiceId: string): Promise<string | null> {
  return getInvoicePaymentIntentId(await stripe.invoices.retrieve(invoiceId, { expand: ["payments"] }));
}

/** Basil moved the billing period from the subscription onto its items. Unix seconds. */
// deno-lint-ignore no-explicit-any
export function getSubscriptionPeriod(subscription: any): { start: number | null; end: number | null } {
  const item = subscription?.items?.data?.[0];
  return {
    start: subscription?.current_period_start ?? item?.current_period_start ?? null,
    end: subscription?.current_period_end ?? item?.current_period_end ?? null,
  };
}
