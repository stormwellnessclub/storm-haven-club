// @ts-nocheck — executed with Bun, like the other isolated rule tests.
import { describe, expect, test } from "bun:test";
import { SOCIETY_THEMES, selectableSocietyThemes } from "./societyPreferences";

describe("Society reading preferences", () => {
  test("fiction is not a selectable or resubmitted topic", () => {
    expect(SOCIETY_THEMES).not.toContain("Literary fiction");
    expect(selectableSocietyThemes(["Literary fiction", "Memoir"])).toEqual(["Memoir"]);
  });

  test("members can choose Other alongside nonfiction topics", () => {
    expect(selectableSocietyThemes(["Other", "Personal growth"])).toEqual(["Other", "Personal growth"]);
  });
});