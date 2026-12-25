import { describe, it, expect } from "vitest";
import { canApply, cleanInviteToken, membershipInterestSchema, requestStage } from "./membershipInterest";
import { laterSubmission } from "../../supabase/functions/membership-interest/submission";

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
    expect(membershipInterestSchema.safeParse({ first_name: "A", last_name: "B", sex: "female", email: "a@b.co", phone: "313-555-0100" }).success).toBe(true);
    expect(membershipInterestSchema.safeParse({ first_name: "", last_name: "B", sex: "female", email: "a@b.co", phone: "313-555-0100" }).success).toBe(false);
    expect(membershipInterestSchema.safeParse({ first_name: "A", last_name: "B", sex: "female", email: "nope", phone: "313-555-0100" }).success).toBe(false);
    expect(membershipInterestSchema.safeParse({ first_name: "A", last_name: "B", sex: "female", email: "a@b.co", phone: "" }).success).toBe(false);
  });
  it("requires a Female or Male choice for each new request", () => {
    const form = { first_name: "A", last_name: "B", email: "a@b.co", phone: "313-555-0100" };
    for (const sex of [undefined, "", "other", null]) {
      expect(membershipInterestSchema.safeParse({ ...form, sex }).success).toBe(false);
    }
    for (const sex of ["female", "male"]) {
      expect(membershipInterestSchema.safeParse({ ...form, sex }).success).toBe(true);
    }
  });
  it("records a changed Sex answer without replacing the original request", () => {
    const original = { first_name: "A", last_name: "B", sex: "female", phone: "313-555-0100", later_submissions: [] };
    const entry = { ...original, sex: "male" };
    const next = laterSubmission(original, entry, "2026-12-25T10:00:00Z");
    expect(next).toEqual([{ submitted_at: "2026-12-25T10:00:00Z", first_name: "A", last_name: "B", sex: "male", phone: "313-555-0100", membership_tier: null, referred_by_member: null, note: null }]);
    expect(original.sex).toBe("female");
    expect(original.later_submissions).toEqual([]);
    expect(laterSubmission({ ...original, later_submissions: next }, entry, "2026-12-25T11:00:00Z")).toBeNull();
    expect(laterSubmission({ ...original, sex: null }, entry, "2026-12-25T10:00:00Z")?.[0].sex).toBe("male");
  });
  it("shows each request's stage from its status and whether the private link was opened", () => {
    expect(requestStage({ status: "new" })).toBe("requested");
    expect(requestStage({ status: "invited", invite_opened_at: null })).toBe("invited");
    expect(requestStage({ status: "invited", invite_opened_at: "2026-12-20T12:00:00Z" })).toBe("opened");
    expect(requestStage({ status: "applied", invite_opened_at: "2026-12-20T12:00:00Z" })).toBe("applied");
    expect(requestStage({ status: "declined" })).toBe("declined");
  });
});
