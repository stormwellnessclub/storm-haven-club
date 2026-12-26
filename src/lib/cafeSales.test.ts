// @ts-nocheck -- Bun test runner types are not part of browser compilation.
import { describe, expect, it } from "bun:test";
import { cafeItemsFromOrder, cafeSaleFromCharge } from "./cafeSales";
import { posChargeType, posPaymentType } from "./posChargeType";

describe("café tickets", () => {
  const order = [
    { name: "Latte", price: 6, quantity: 2, category: "Coffee" },
    { name: "Grip Socks - M", price: 18, quantity: 1, category: "Accessories", kind: "merch" },
    { name: "Gummies", price: 25, quantity: 1, category: "Supplements" },
    { name: "Prepaid item credit", price: -6, quantity: 1, category: "Credit" },
    { name: "MI Sales Tax (6%)", price: 2.6, quantity: 1, category: "Tax" },
    { name: "Processing Fee", price: 1.5, quantity: 1, category: "Fee" },
  ];
  it("keeps café goods only: no tax, card fee, credit or shop goods", () => {
    expect(cafeItemsFromOrder(order).map((i) => i.name)).toEqual(["Latte"]);
  });
  it("leaves out categories the shop uses", () => {
    expect(cafeItemsFromOrder([{ name: "Hat", price: 30, quantity: 1, category: "Headwear" }], new Set(["headwear"]))).toEqual([]);
  });
  it("takes tax and the card fee out of older account charges", () => {
    const sale = cafeSaleFromCharge({
      id: "c", created_at: "2026-11-02T15:00:00Z", amount: 1200, member_id: null, stripe_payment_intent_id: null,
      description: "Cafe - Latte | Cafe - Muffin (incl. MI 6% tax) (includes $0.60 processing fee)",
      metadata: { tax_cents: 60, processing_fee_cents: 60 },
    });
    expect(sale?.total_amount).toBeCloseTo(10.8);
    expect(sale?.items).toHaveLength(2);
  });
  it("uses recorded line types when the register saved them", () => {
    const sale = cafeSaleFromCharge({
      id: "c", created_at: "2026-11-02T15:00:00Z", amount: 5000, member_id: null, stripe_payment_intent_id: "pi",
      description: "Cafe - Latte | Apparel - Hat",
      metadata: { line_items: [{ name: "Latte", quantity: 1, unit_price: 6, chargeType: "cafe" }, { name: "Hat", quantity: 1, unit_price: 30, chargeType: "merch" }] },
    });
    expect(sale?.total_amount).toBe(6);
  });
});

describe("register line types", () => {
  it("tags shop, spa and café lines", () => {
    expect(posChargeType({ kind: "merch", categoryName: "Tees" })).toBe("merch");
    expect(posChargeType({ categoryName: "Spa" })).toBe("spa");
    expect(posChargeType({ categoryName: "Smoothies" })).toBe("cafe");
    expect(posPaymentType(["cafe", "cafe"])).toBe("cafe_order");
    expect(posPaymentType(["cafe", "merch"])).toBe("pos");
  });
});
