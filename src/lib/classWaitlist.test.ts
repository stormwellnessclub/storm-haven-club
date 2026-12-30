import { expect, it } from "vitest";
import { requireWaitlistSave } from "./classWaitlist";
it("never reports a refused promotion as successful", () => {
  expect(() => requireWaitlistSave({ data: null, error: { message: "Staff access required" } })).toThrow("Staff access required");
});
it("shows a refused business result instead of confirming promotion", () => {
  expect(() => requireWaitlistSave({ data: { success: false, error: "Class is full" }, error: null })).toThrow("Class is full");
});
it("requires a saved booking before success or confirmation messages", () => {
  expect(() => requireWaitlistSave({ data: { success: true }, error: null })).toThrow("not saved");
  expect(requireWaitlistSave({ data: { success: true, booking_id: "saved" }, error: null })).toEqual({ booking_id: "saved", already_existed: false });
});
it("identifies an already saved booking so retry never sends another confirmation", () => {
  expect(requireWaitlistSave({ data: { success: true, booking_id: "saved", already_existed: true }, error: null }).already_existed).toBe(true);
});