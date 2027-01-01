import { expect, it } from "vitest";
import { canAccessPage } from "./permissions";

it("lets trainers open clients and sessions but not requests, payments or members", () => {
  for (const p of ["/admin/pt/m", "/admin/pt/m/today", "/admin/pt/m/clients/abc", "/admin/pt/m/session/abc/live"]) expect(canAccessPage(["class_instructor"], p)).toBe(true);
  for (const p of ["/admin/pt/m/requests", "/admin/payments", "/admin/members", "/admin/payroll"]) expect(canAccessPage(["class_instructor"], p)).toBe(false);
});
