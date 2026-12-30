import { expect, it } from "vitest";
import { NON_MEMBER_SINGLE_CLASS_CENTS, NON_MEMBER_SINGLE_CLASS_DOLLARS, singleClassChargeCents } from "./classPassPricing";

it("charges the owner-approved $35 for a non-member single class", () => {
  expect(singleClassChargeCents("nonmember")).toBe(3500);
  expect(NON_MEMBER_SINGLE_CLASS_CENTS).toBe(3500);
  expect(NON_MEMBER_SINGLE_CLASS_DOLLARS).toBe(35);
});
it("leaves the member single-class price at $25", () => {
  expect(singleClassChargeCents("member")).toBe(2500);
});
