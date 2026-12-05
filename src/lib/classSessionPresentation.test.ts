// @ts-nocheck -- Bun test runner types are not part of browser compilation.
import { expect, it } from "bun:test";
import { classSessionPresentation } from "./classSessionPresentation";

const ride = { id: "6d1d0335-3f61-4ac3-8138-d1b7752bf582", session_date: "2026-12-31" };

it("selects only the December 31 special session", () => {
  expect(classSessionPresentation(ride)).not.toBeNull();
  expect(classSessionPresentation({ ...ride, session_date: "2026-12-30" })).toBeNull();
});

it("leaves every other class unchanged, including other December 31 classes", () => {
  expect(classSessionPresentation({ ...ride, id: "another-class" })).toBeNull();
});