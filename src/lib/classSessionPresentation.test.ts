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

it("selects the Mat Sculpt finale only on December 31", () => {
  const sculpt = { id: "ab437f88-083b-487d-a7cf-bf83360f731d", session_date: "2026-12-31" };
  expect(classSessionPresentation(sculpt)?.category).toBe("aerobics");
  expect(classSessionPresentation({ ...sculpt, session_date: "2027-01-07" })).toBeNull();
});

it("keeps cycling and Mat Sculpt separate for class display", () => {
  expect(classSessionPresentation(ride)?.category).toBe("cycling");
  expect(classSessionPresentation(ride)?.theme).toBe("spin");
  expect(classSessionPresentation({ ...ride, id: "ab437f88-083b-487d-a7cf-bf83360f731d" })?.theme).toBe("sculpt");
});