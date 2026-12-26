import { describe, expect, it } from "vitest";
import { firstFollowUpReady, reasonLabel } from "./checkoutOutreach";

describe("unfinished checkout wording", () => {
  it("cannot be switched on without a subject, note and button", () => {
    expect(firstFollowUpReady({ step1_subject: "a", step1_body: "b", step1_button: "c" })).toBe(true);
    expect(firstFollowUpReady({ step1_subject: "a", step1_body: " ", step1_button: "c" })).toBe(false);
    expect(firstFollowUpReady({})).toBe(false);
  });
  it("explains why someone was not contacted", () => {
    expect(reasonLabel("event_full")).toBe("The event is full");
    expect(reasonLabel(null)).toBe("");
  });
});
