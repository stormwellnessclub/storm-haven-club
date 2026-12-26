/** What a café-register cart line is, so the revenue ledger and café reports place it exactly. */
export type PosChargeType = "cafe" | "merch" | "spa";

const SHOP_CATEGORY_RE = /\b(retail|shop|merch|apparel|accessor\w*|gear|socks?|supplements?|vitamins?)\b/i;
const SPA_CATEGORY_RE = /\b(spa|massage|facial|red light|rlt|cryo|sauna|recovery)\b/i;

export function posChargeType(item: { kind?: "cafe" | "merch"; categoryName?: string | null }): PosChargeType {
  if (item.kind === "merch" || SHOP_CATEGORY_RE.test(item.categoryName || "")) return "merch";
  if (SPA_CATEGORY_RE.test(item.categoryName || "")) return "spa";
  return "cafe";
}

/** The register's payment type: café when the cart is all café, shop when all shop goods. */
export function posPaymentType(types: PosChargeType[]): string {
  if (types.length > 0 && types.every((t) => t === "cafe")) return "cafe_order";
  if (types.length > 0 && types.every((t) => t === "merch")) return "merch_order";
  return "pos";
}
