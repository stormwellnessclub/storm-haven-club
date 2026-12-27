import { describe, expect, it } from "vitest";
import { checkWords, firstName, isKind, stillWaiting } from "./rules";

describe("approved replies", () => {
  it("refuses empty, oversized and unfinished words", () => {
    for (const w of [undefined, "", "Hi", "x".repeat(3001), "We can see you on [day], just reply to this email."]) expect(checkWords(w)).toHaveProperty("problem");
    expect(checkWords("  Thank you for asking about training.  ")).toEqual({ words: "Thank you for asking about training." });
  });
  it("answers only the three kinds of request it knows", () => {
    expect(["training", "spa", "private"].every(isKind)).toBe(true);
    for (const k of ["invite", "quiet", "toString", null]) expect(isKind(k)).toBe(false);
  });
  it("writes only to someone still waiting", () => {
    const t = { email: "a@example.com", status: "new", request_kind: "inquiry", request_status: "requested", converted_at: null };
    expect(stillWaiting("training", t)).toBe(true);
    for (const o of [{ status: "contacted" }, { converted_at: "2026-12-01" }, { request_status: "declined" }, { request_kind: "appointment_request" }, { email: null }]) expect(stillWaiting("training", { ...t, ...o })).toBe(false);
    expect(stillWaiting("spa", { email: "a@example.com", status: "booked" })).toBe(false); expect(stillWaiting("spa", null)).toBe(false);
  });
  it("greets by first name from whichever field the request has", () => {
    expect([{ full_name: "Sam Lee" }, { name: " Ana  B" }, { first_name: "Jo" }, {}].map(firstName)).toEqual(["Sam", "Ana", "Jo", "there"]);
  });
});
