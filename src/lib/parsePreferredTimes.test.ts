import { describe, expect, it } from "vitest";
import { MAX_NOTE_LENGTH, parsePreferredTimes } from "./parsePreferredTimes";

describe("training request times note", () => {
  it("a very long, oddly spaced note from the public form is read quickly", () => {
    const hostile = "m" + " ".repeat(60000) + "x " + "m , ".repeat(20000) + "!";
    const started = performance.now();
    const result = parsePreferredTimes(hostile);
    expect(performance.now() - started).toBeLessThan(1000);
    expect(result.raw.length).toBeLessThanOrEqual(MAX_NOTE_LENGTH);
  });
  it("still reads compact day lists", () => {
    expect(parsePreferredTimes("M, W, F mornings").days).toEqual(expect.arrayContaining([1, 3, 5]));
    expect(parsePreferredTimes("T / R after 5pm").days).toEqual(expect.arrayContaining([2, 4]));
  });
});
