import { expect, it } from "vitest";
import { choosePass, heldByPass, passSessionsText } from "./ptPassChoice";

const legacy = { id: "legacy", sessions_remaining: 1, sessions_total: 100 };
const big = { id: "big", sessions_remaining: 80, sessions_total: 80 };

it("skips a package whose last session is already held and uses the next one", () => {
  const held = heldByPass([{ pass_id: "legacy" }]);
  expect(choosePass([legacy, big], held, "")).toBe("big");
  expect(choosePass([legacy, big], held, "legacy")).toBe("big");
});
it("keeps the earliest package while it has a free session, and a staff choice", () => {
  expect(choosePass([legacy, big], {}, "")).toBe("legacy");
  expect(choosePass([legacy, big], {}, "big")).toBe("big");
  expect(choosePass([], {}, "big")).toBe("");
});
it("shows held sessions", () => {
  expect(passSessionsText(legacy, { legacy: 1 })).toBe("1/100 · 0 free, 1 held");
  expect(passSessionsText(big, {})).toBe("80/80");
});
