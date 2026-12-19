import { describe, expect, it } from "vitest";
import { isLowCafeReview } from "./cafeReviewFlag";

describe("café review flag", () => {
  it("flags 1 to 3 stars for the owner", () => {
    expect([1, 2, 3].map(isLowCafeReview)).toEqual([true, true, true]);
  });
  it("does not flag 4 or 5 stars", () => {
    expect([4, 5].map(isLowCafeReview)).toEqual([false, false]);
  });
});
