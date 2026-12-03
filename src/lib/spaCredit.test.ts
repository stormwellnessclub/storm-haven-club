// @ts-nocheck -- Bun test runner types are not part of browser compilation.
import { describe, it, expect } from "bun:test";
import { usableSpaCredits, isSpaCredit } from "./spaCredit";

describe("spa credit", () => {
  it("shows only active spa credits with money left", () => {
    const cards = [
      { id: "a", service_label: "Spa credit", status: "active", balance_cents: 15640 },
      { id: "b", service_label: "Spa credit", status: "active", balance_cents: 0 },
      { id: "c", service_label: "Spa credit", status: "void", balance_cents: 5000 },
      { id: "d", service_label: null, status: "active", balance_cents: 10000 },
    ];
    expect(usableSpaCredits(cards).map((c) => c.id)).toEqual(["a"]);
  });
  it("does not treat gifts as spa credit", () => {
    expect(isSpaCredit({ service_label: "60-min Massage", status: "active", balance_cents: 1 })).toBe(false);
  });
});
