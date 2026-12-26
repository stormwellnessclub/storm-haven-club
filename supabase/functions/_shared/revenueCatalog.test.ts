import { describe, expect, it } from "vitest";
import { areaForMenuCategory, areaFromCatalog, areaFromWording, isCafeRegisterSale, parseDescriptionSegments } from "./revenueClassifier.ts";

const catalog = [
  { name: "Tuna Melt", area: "cafe" },
  { name: "BLOOM", area: "cafe" },
  { name: "Grip Socks", area: "shop" },
  { name: "Storm Grip Socks", area: "shop" },
  { name: "Red Light Add-on", area: "spa" },
];

describe("café sales without a café label", () => {
  it("finds menu items by name, including staff-discount wording", () => {
    expect(areaFromCatalog("Staff Discount 15% Tuna Melt", catalog)).toBe("cafe");
    expect(areaFromCatalog("BLOOM - ANY - (12)", catalog)).toBe("cafe");
    expect(areaFromCatalog("mini bloom", catalog)).toBe("cafe");
  });
  it("prefers the longest name and keeps shop goods in the shop", () => {
    expect(areaFromCatalog("Storm Grip Socks - M / Black", catalog)).toBe("shop");
  });
  it("needs whole words", () => {
    expect(areaFromCatalog("Bloomfield guest", catalog)).toBeNull();
  });
  it("treats both café registers as café unless the item is a shop product", () => {
    expect(isCafeRegisterSale("Front Desk POS - Matcha, Bagel")).toBe(true);
    expect(isCafeRegisterSale("Cafe POS - Latte")).toBe(true);
    expect(isCafeRegisterSale("[CASH] Front Desk POS - Latte")).toBe(true);
    expect(isCafeRegisterSale("Spa: Massage")).toBe(false);
    expect(areaFromWording("Matcha Cloud", catalog, true)).toBe("cafe");
    expect(areaFromWording("Grip Socks - S", catalog, true)).toBe("shop");
    expect(areaFromWording("Matcha Cloud", catalog, false)).toBeNull();
  });
  it("sorts menu categories that are really shop goods or spa services", () => {
    expect(areaForMenuCategory("Smoothies")).toBe("cafe");
    expect(areaForMenuCategory("Retail")).toBe("shop");
    expect(areaForMenuCategory("Supplements")).toBe("shop");
    expect(areaForMenuCategory("Spa")).toBe("spa");
  });
  it("still reads labelled café segments as before", () => {
    expect(parseDescriptionSegments("2x Cafe - Latte | Kids Care Single Session")[0].area).toBe("cafe");
  });
});
