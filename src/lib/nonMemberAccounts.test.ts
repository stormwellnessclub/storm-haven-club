import { describe, expect, it } from "vitest";
import { isUnmergedAccount } from "./nonMemberAccounts";

describe("non-member merge visibility", () => {
  it("keeps the canonical account and hides its retained duplicate", () => {
    const rows = [
      { user_id: "actual-login", merged_into_user_id: null },
      { user_id: "profile-record-id", merged_into_user_id: "actual-login" },
    ];
    expect(rows.filter(isUnmergedAccount).map((row) => row.user_id)).toEqual(["actual-login"]);
    expect(rows).toHaveLength(2);
  });
  it("does not reintroduce a merged profile through the pass-owner fallback", () => {
    expect(isUnmergedAccount({ merged_into_user_id: "actual-login" })).toBe(false);
    expect(isUnmergedAccount({ merged_into_user_id: null })).toBe(true);
  });
  it("keeps legacy unmerged results when the marker was not selected", () => {
    expect(isUnmergedAccount({})).toBe(true);
  });
});