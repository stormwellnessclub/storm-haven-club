import { describe, expect, it } from "vitest";
import { membershipEstimate } from "./membershipEstimate";

describe("existing membership amounts in application estimates", () => {
  it("shows Silver monthly dues and the separate initiation fee without duplicating initiation", () => {
    expect(membershipEstimate("Silver Membership", "Women", false)).toMatchObject({
      dues: 200, annualFee: 300, duesProcessing: 6.29, feeProcessing: 9.27, initialTotal: 515.56,
    });
  });
  it("switches to existing full-year dues for a founding selection", () => {
    expect(membershipEstimate("Silver Membership", "Women", true)).toMatchObject({ dues: 2400, annualFee: 300, founding: true });
  });
  it("uses the existing men's amounts rather than women's amounts", () => {
    expect(membershipEstimate("Gold Membership", "Men", false)).toMatchObject({ dues: 155, annualFee: 175 });
  });
  it("does not quote a zero-dollar Diamond membership for men", () => {
    expect(membershipEstimate("Diamond Membership", "Men", false)).toBeNull();
  });
  it("does not guess prices before a tier and gender are selected", () => {
    expect(membershipEstimate("", "Women", false)).toBeNull();
    expect(membershipEstimate("Gold Membership", "", false)).toBeNull();
    expect(membershipEstimate("Unknown", "Women", false)).toBeNull();
  });
});