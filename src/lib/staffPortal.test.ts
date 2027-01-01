import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { safeInternalPath, staffLandingPage } from "./staffLanding";
import { savedAppFor } from "./savedApp";
import { itemDetail, itemLink, type TeamItem } from "./teamSchedule";
import { scopeForLocation } from "./tabAuthScope";

describe("where staff land after signing in", () => {
  it("opens the page they asked for when they may open it", () => {
    expect(staffLandingPage(["super_admin"], "/admin/members/1?tab=a")).toBe("/admin/members/1?tab=a");
    expect(staffLandingPage(["class_instructor"], "/member/book")).toBe("/member/book");
    expect(staffLandingPage(["class_instructor"], "/team/class/1")).toBe("/team/class/1");
  });
  it("otherwise opens their staff home", () => {
    expect(staffLandingPage(["admin"], null)).toBe("/admin");
    expect(staffLandingPage(["class_instructor"], null)).toBe("/team");
    expect(staffLandingPage(["class_instructor"], "/admin")).toBe("/team");
    expect(staffLandingPage(["class_instructor"], "/admin/payments")).toBe("/team");
    expect(staffLandingPage(["front_desk"], "/admin/reports")).toBe("/frontdesk");
  });
  it("never leaves the site", () => {
    for (const bad of ["https://x.com", "//x.com", "/\\x.com", "", null]) expect(safeInternalPath(bad)).toBeNull();
    expect(safeInternalPath("/member")).toBe("/member");
  });
});

it("saves each side of the site as its own icon", () => {
  expect(savedAppFor("/admin/members").manifest).toBe("/admin.webmanifest");
  expect(savedAppFor("/team").manifest).toBe("/team.webmanifest");
  expect(savedAppFor("/teamwork").manifest).toContain("/manifest.webmanifest");
  for (const k of ["admin", "team"]) {
    const m = JSON.parse(readFileSync(`public/${k}.webmanifest`, "utf8"));
    expect([m.start_url, m.id]).toEqual([`/${k}`, `/${k}`]);
  }
});

it("keeps the Team page on the main sign-in, not the shared front desk one", () => {
  expect(scopeForLocation("/team", "", true)).toBe("main");
  expect(scopeForLocation("/member", "", true)).toBe("frontdesk");
});

it("describes and links schedule items", () => {
  const base = { item_id: "1", place: "Studio A", booked: 3, capacity: 10, status: "scheduled" } as TeamItem;
  expect(itemDetail({ ...base, kind: "class" })).toBe("Studio A, 3 of 10 booked");
  expect(itemDetail({ ...base, kind: "class", status: "cancelled" })).toBe("Studio A, Cancelled");
  expect(itemLink({ ...base, kind: "class" }, false)).toBe("/team/class/1");
  expect(itemLink({ ...base, kind: "class", status: "cancelled" }, true)).toBeNull();
  expect(itemLink({ ...base, kind: "training" }, false)).toBeNull();
});
