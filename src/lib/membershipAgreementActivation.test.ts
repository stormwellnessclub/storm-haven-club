import { beforeEach, expect, it, vi } from "vitest";
import { MEMBERSHIP_AGREEMENT_VERSION_ID } from "./membershipAgreement";

const { from, calls, results } = vi.hoisted(() => ({
  from: vi.fn(), calls: [] as Array<{ table: string; filters: any[] }>, results: [] as any[],
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from } }));
import { applicationHasCurrentAgreement } from "./membershipAgreementActivation";

beforeEach(() => {
  calls.length = 0; results.length = 0; from.mockReset();
  from.mockImplementation((table: string) => {
    const call = { table, filters: [] as any[] }; calls.push(call);
    const result = results.shift();
    const query: any = { then: (resolve: any) => Promise.resolve(result).then(resolve) };
    for (const method of ["select", "eq", "in", "is", "ilike", "limit", "single", "maybeSingle"]) {
      query[method] = (...args: any[]) => { call.filters.push([method, ...args]); return query; };
    }
    return query;
  });
});
const ok = (data: any) => ({ data, error: null });

it("accepts current application signing without requiring a member", async () => {
  results.push(ok([{ id: "signature" }]));
  expect(await applicationHasCurrentAgreement("app")).toBe(true);
  expect(calls).toHaveLength(1);
  expect(calls[0].filters).toContainEqual(["eq", "version_id", MEMBERSHIP_AGREEMENT_VERSION_ID]);
  expect(calls[0].filters).toContainEqual(["eq", "source", "application"]);
});
it("accepts a current portal signature on the application's linked member", async () => {
  results.push(ok([]), ok({ user_id: null }), ok([{ id: "member" }]), ok([{ id: "portal-signature" }]));
  expect(await applicationHasCurrentAgreement("app")).toBe(true);
  expect(calls[2].filters).toContainEqual(["eq", "agreement_source_application_id", "app"]);
  expect(calls[3].filters).toContainEqual(["in", "member_id", ["member"]]);
  expect(calls[3].filters).toContainEqual(["eq", "version_id", MEMBERSHIP_AGREEMENT_VERSION_ID]);
  expect(calls[3].filters.some(f => f[1] === "source")).toBe(false);
});
it("accepts an older pending member's portal signature through the linked account", async () => {
  results.push(ok([]), ok({ user_id: "account" }), ok([]), ok([{ id: "legacy-member" }]), ok([{ id: "portal-signature" }]));
  expect(await applicationHasCurrentAgreement("app")).toBe(true);
  expect(calls[3].filters).toContainEqual(["eq", "user_id", "account"]);
  expect(calls[3].filters).toContainEqual(["is", "agreement_source_application_id", null]);
  expect(calls[3].filters).toContainEqual(["eq", "status", "pending_activation"]);
  expect(calls.every(c => c.filters.every(f => f[1] !== "email"))).toBe(true);
});
it("blocks a linked member with no current-version signature", async () => {
  results.push(ok([]), ok({ user_id: null }), ok([{ id: "member" }]), ok([]));
  expect(await applicationHasCurrentAgreement("app")).toBe(false);
});
it("recognizes portal signing on the same unique legacy member selected by staff activation", async () => {
  results.push(ok([]), ok({ user_id: null, email: "legacy@example.test" }), ok([]), ok({ id: "staff-target" }), ok([{ id: "portal-signature" }]));
  expect(await applicationHasCurrentAgreement("app")).toBe(true);
  expect(calls[3].filters).toContainEqual(["ilike", "email", "legacy@example.test"]);
  expect(calls[3].filters).toContainEqual(["maybeSingle"]);
  expect(calls[4].filters).toContainEqual(["in", "member_id", ["staff-target"]]);
});
it("does not treat a matching email as a signature", async () => {
  results.push(ok([]), ok({ user_id: null, email: "legacy@example.test" }), ok([]), ok({ id: "unsigned" }), ok([]));
  expect(await applicationHasCurrentAgreement("app")).toBe(false);
});
it("fails closed when the legacy activation target is ambiguous", async () => {
  results.push(ok([]), ok({ user_id: null, email: "legacy@example.test" }), ok([]), { data: null, error: new Error("Multiple members") });
  await expect(applicationHasCurrentAgreement("app")).rejects.toThrow("Multiple members");
});
it("does not use an unrelated member or email when no account is linked", async () => {
  results.push(ok([]), ok({ user_id: null }), ok([]));
  expect(await applicationHasCurrentAgreement("app")).toBe(false);
  expect(calls).toHaveLength(3);
});
it("fails closed on verification errors", async () => {
  results.push({ data: null, error: new Error("Read refused") });
  await expect(applicationHasCurrentAgreement("app")).rejects.toThrow("Read refused");
});