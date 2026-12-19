import { describe, expect, it } from "vitest";
import { applicationAnswer } from "./applicationAnswer";

describe("recorded application answers", () => {
  it("distinguishes an explicit No from a missing historical answer", () => {
    expect(applicationAnswer(false)).toBe("No");
    expect(applicationAnswer(null)).toBe("Not recorded");
    expect(applicationAnswer(undefined)).toBe("Not recorded");
  });
  it("shows an affirmative answer", () => {
    expect(applicationAnswer(true)).toBe("Yes");
  });
  it("preserves the full written answer and line breaks", () => {
    const answer = "My goals\n" + "A detailed response. ".repeat(200);
    expect(applicationAnswer(answer)).toBe(answer);
  });
  it("does not invent answers for blank historical fields", () => {
    expect(applicationAnswer("")).toBe("Not recorded");
    expect(applicationAnswer(" ")).toBe("Not recorded");
    expect(applicationAnswer("No")).toBe("No");
  });
});