// @ts-nocheck -- Bun test runner types are not part of browser compilation.
import { describe, expect, it } from "bun:test";
import { isSelfReferral } from "./selfReferral";

describe("isSelfReferral", () => {
  it("flags the applicant's own name, ignoring capitals and spacing", () => {
    expect(isSelfReferral("Areej daghlas", "Areej  Daghlas ")).toBe(true);
  });
  it("does not flag a different member's name", () => {
    expect(isSelfReferral("Deanna Beydoun", "Fatima Baydoun")).toBe(false);
  });
  it("does not flag a blank referral", () => {
    expect(isSelfReferral("", "Marwa Alsaid")).toBe(false);
  });
});
