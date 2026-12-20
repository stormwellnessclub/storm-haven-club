import { describe, it, expect } from "vitest";
import { canApply, cleanInviteToken, membershipInterestSchema } from "./membershipInterest";

describe("membership applications closed", () => {
  it("shows the application only when open or when access was granted", () => {
    expect(canApply({ open: false, invited: false })).toBe(false);
    expect(canApply(null)).toBe(false);
    expect(canApply({ open: true, invited: false })).toBe(true);
    expect(canApply({ open: false, invited: true })).toBe(true);
  });
  it("ignores anything that is not a private access code", () => {
    expect(cleanInviteToken("abc")).toBeNull();
    expect(cleanInviteToken(null)).toBeNull();
    expect(cleanInviteToken("0F8FAD5B-D9CB-469F-A165-70867728950E")).toBe("0f8fad5b-d9cb-469f-a165-70867728950e");
  });
  it("requires name, email and phone on the interest form", () => {
    expect(membershipInterestSchema.safeParse({ first_name: "A", last_name: "B", email: "a@b.co", phone: "313-555-0100" }).success).toBe(true);
    expect(membershipInterestSchema.safeParse({ first_name: "", last_name: "B", email: "a@b.co", phone: "313-555-0100" }).success).toBe(false);
    expect(membershipInterestSchema.safeParse({ first_name: "A", last_name: "B", email: "nope", phone: "313-555-0100" }).success).toBe(false);
    expect(membershipInterestSchema.safeParse({ first_name: "A", last_name: "B", email: "a@b.co", phone: "" }).success).toBe(false);
  });
});
