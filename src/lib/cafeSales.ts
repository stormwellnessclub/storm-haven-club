import { supabase } from "@/integrations/supabase/client";
import { fetchAllRows } from "@/lib/fetchAllRows";
import { clubRange } from "@/lib/paymentTracking";
import { fetchRevenueSummary, sumRows, type RevenueSummaryRow, type Totals } from "@/lib/revenueLedger";

/**
 * Café reporting has two sources, each used only for what it is good at:
 *  - Money (sales, tax, card fees, refunds) comes from the revenue ledger, area "cafe",
 *    like every revenue report (see AGENTS.md).
 *  - Tickets come from café orders plus older café charges to an account, for order
 *    counts and what sold. Tax, card fee and credit lines, shop goods, and tickets
 *    that are still pending or cancelled are never counted as café items.
 */

export interface CafeSaleItem {
  name: string;
  category: string;
  quantity: number;
  /** Register price of one unit before tax and card fees, when known. */
  unitPrice: number | null;
}

export interface CafeSale {
  id: string;
  created_at: string;
  /** Café goods on this ticket at register price, before tax and card fees, in dollars. */
  total_amount: number;
  items: CafeSaleItem[];
  payment_method: string;
  status: string;
  source: "manual_charges" | "cafe_orders";
  memberId?: string | null;
}

export interface CafeTickets {
  sales: CafeSale[];
  /** Tickets left out because they were never completed (still pending). */
  pending: number;
}

const COUNTED_STATUSES = ["completed", "ready", "preparing"];
const NOT_GOODS_RE = /^(tax|fee|credit|discount)$/i;
const NOT_GOODS_NAME_RE = /sales tax|processing fee|cash credit|item credit/i;
const SHOP_CATEGORY_RE = /\b(retail|shop|merch|apparel|accessor\w*|gear|socks?|supplements?|vitamins?)\b/i;
const TRAILING_NOTES = /\s*\((?:incl\.[^)]*|includes[^)]*)\)\s*/gi;

interface RawItem {
  name?: string; itemName?: string; item_name?: string;
  quantity?: number; qty?: number; price?: number; unit_price?: number;
  category?: string; categoryName?: string; category_name?: string;
  kind?: string; chargeType?: string;
}

/** Café goods only, from a café order's saved lines. */
export function cafeItemsFromOrder(orderItems: unknown, shopCategories: Set<string> = new Set()): CafeSaleItem[] {
  if (!Array.isArray(orderItems)) return [];
  return (orderItems as RawItem[])
    .filter((it) => {
      const category = it.category || it.categoryName || it.category_name || "";
      const name = it.name || it.itemName || it.item_name || "";
      if (it.kind && it.kind !== "cafe") return false;
      if (NOT_GOODS_RE.test(category) || NOT_GOODS_NAME_RE.test(name)) return false;
      if (SHOP_CATEGORY_RE.test(category) || shopCategories.has(category.toLowerCase())) return false;
      return (Number(it.price ?? it.unit_price) || 0) >= 0;
    })
    .map((it) => ({
      name: it.name || it.itemName || it.item_name || "Unknown item",
      category: it.category || it.categoryName || it.category_name || "Café",
      quantity: Number(it.quantity || it.qty) || 1,
      unitPrice: it.price ?? it.unit_price ?? null,
    }));
}

const goodsValue = (items: CafeSaleItem[]) => items.reduce((s, it) => s + (Number(it.unitPrice) || 0) * it.quantity, 0);

function isCafeSegment(seg: string): boolean {
  return /^\s*(?:\d+x\s*)?caf[eé]\s*(?:-|order)/i.test(seg.trim());
}

function parseSegment(seg: string): CafeSaleItem {
  const raw = seg.trim();
  const qtyMatch = raw.match(/^(\d+)x\s+/i);
  const quantity = qtyMatch ? parseInt(qtyMatch[1], 10) : 1;
  const withoutQty = qtyMatch ? raw.slice(qtyMatch[0].length) : raw;
  const parts = withoutQty.split(" - ").map((p) => p.trim()).filter(Boolean);
  const name = parts.length > 1 ? parts.slice(1).filter((p) => !p.startsWith("(")).join(" - ") || parts[1] : withoutQty;
  return { name: name || withoutQty, category: "Café", quantity, unitPrice: null };
}

/** Split an account charge's description into café items and the café share of the cart. */
export function parseCafeDescription(desc: string): { items: CafeSaleItem[]; cafeShare: number } {
  const cleaned = (desc || "").replace(/^\s*\[[^\]]+\]\s*/, "").replace(TRAILING_NOTES, " ").trim();
  const segments = cleaned.split("|").map((s) => s.trim()).filter(Boolean);
  const cafeSegments = segments.filter(isCafeSegment);
  if (cafeSegments.length === 0) return { items: [], cafeShare: 0 };
  return { items: cafeSegments.map(parseSegment), cafeShare: cafeSegments.length / segments.length };
}

interface ManualChargeRow {
  id: string;
  created_at: string;
  amount: number | null;
  description: string | null;
  metadata: Record<string, any> | null;
  stripe_payment_intent_id: string | null;
  member_id: string | null;
}

/** Café goods on an older account charge: its recorded lines, else its description. */
export function cafeSaleFromCharge(mc: ManualChargeRow): CafeSale | null {
  const lines: RawItem[] = Array.isArray(mc.metadata?.line_items) ? mc.metadata!.line_items : [];
  let items: CafeSaleItem[];
  let total: number;
  if (lines.some((l) => l.chargeType)) {
    items = lines
      .filter((l) => l.chargeType === "cafe")
      .map((l) => ({ name: l.name || "Café item", category: "Café", quantity: Number(l.quantity) || 1, unitPrice: Number(l.unit_price) || 0 }));
    total = goodsValue(items);
  } else {
    const parsed = parseCafeDescription(mc.description || "");
    items = parsed.items;
    // Take the tax and card fee out of what was charged before sharing it out.
    const tax = Number(mc.metadata?.tax_cents) || 0;
    const fee = Number(mc.metadata?.processing_fee_cents) || 0;
    const goodsCents = (mc.amount || 0) - tax - fee;
    total = (parsed.cafeShare * goodsCents) / 100 / (tax || !/incl\.? ?mi 6%/i.test(mc.description || "") ? 1 : 1.06);
  }
  if (items.length === 0) return null;
  return {
    id: mc.id,
    created_at: mc.created_at,
    total_amount: Math.max(0, total),
    items,
    payment_method: "account charge",
    status: "succeeded",
    source: "manual_charges",
    memberId: mc.member_id,
  };
}

async function shopCategoryNames(): Promise<Set<string>> {
  const { data, error } = await supabase.from("merch_products").select("category");
  if (error) throw error;
  return new Set((data ?? []).map((p: { category: string | null }) => (p.category || "").toLowerCase()).filter(Boolean));
}

/** Café tickets for a range of club days: orders plus older café charges to an account. */
export async function fetchCafeTickets(start: Date, end: Date): Promise<CafeTickets> {
  const { from, before } = clubRange({ from: start, to: end });
  const [charges, orders, shopCategories] = await Promise.all([
    fetchAllRows<ManualChargeRow>((f, t) =>
      supabase
        .from("manual_charges")
        .select("id, created_at, amount, description, metadata, stripe_payment_intent_id, member_id")
        .ilike("description", "%cafe -%")
        .in("status", ["succeeded", "partially_refunded"])
        .gte("created_at", from!)
        .lt("created_at", before!)
        .order("created_at")
        .order("id")
        .range(f, t)),
    fetchAllRows<any>((f, t) =>
      supabase
        .from("cafe_orders")
        .select("id, created_at, total_amount, order_items, payment_method, status, payment_intent_id, member_id")
        .in("status", [...COUNTED_STATUSES, "pending"])
        .gte("created_at", from!)
        .lt("created_at", before!)
        .order("created_at")
        .order("id")
        .range(f, t)),
    shopCategoryNames(),
  ]);

  const orderIntents = new Set(orders.map((o) => o.payment_intent_id).filter(Boolean));
  const chargeSales = charges
    .filter((mc) => !mc.stripe_payment_intent_id || !orderIntents.has(mc.stripe_payment_intent_id))
    .map(cafeSaleFromCharge)
    .filter((s): s is CafeSale => !!s);

  let pending = 0;
  const orderSales: CafeSale[] = [];
  for (const o of orders) {
    const items = cafeItemsFromOrder(o.order_items, shopCategories);
    if (items.length === 0) continue;
    if (o.status === "pending") {
      pending++;
      continue;
    }
    orderSales.push({
      id: o.id,
      created_at: o.created_at,
      total_amount: goodsValue(items),
      items,
      payment_method: o.payment_method || "unknown",
      status: o.status,
      source: "cafe_orders",
      memberId: o.member_id,
    });
  }

  return {
    pending,
    sales: [...chargeSales, ...orderSales].sort((a, b) => b.created_at.localeCompare(a.created_at)),
  };
}

/** Café tickets only, for screens that just need what sold. */
export async function fetchCafeSales(start: Date, end: Date): Promise<CafeSale[]> {
  return (await fetchCafeTickets(start, end)).sales;
}

export interface CafeMoney {
  totals: Totals;
  /** Ledger rows for the café, one per club day and payment kind. */
  rows: RevenueSummaryRow[];
}

/** Café money from the revenue ledger: sales after refunds, with tax and card fees kept apart. */
export async function fetchCafeMoney(start: Date, end: Date): Promise<CafeMoney> {
  const rows = (await fetchRevenueSummary(start, end)).filter((r) => r.area === "cafe");
  return { rows, totals: sumRows(rows) };
}
