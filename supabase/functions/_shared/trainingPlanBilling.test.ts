// @vitest-environment node
import { describe, expect, it } from "vitest";
import { isTrainingInvoice, loadTrainingBilling } from "./trainingPlanBilling.ts";

const list = (data: unknown[]) => ({ list: async () => ({ data, has_more: false }) });
const db = (passes: unknown[] = [], open: unknown[] = [], error: unknown = null) => ({
  from: (t: string) => {
    const q: any = { select: () => q, eq: () => q, in: () => q, limit: () => q, then: (ok: any, no: any) => Promise.resolve({ data: t === "pt_passes" ? passes : open, error }).then(ok, no) };
    return q;
  },
});
const dues = { id: "sub_dues", status: "active", metadata: {}, items: { data: [{ price: { metadata: {} } }] } };
const training = { id: "sub_pt", status: "active", metadata: { type: "pt_payment_plan" }, items: { data: [] } };

describe("loadTrainingBilling", () => {
  it("separates a labelled training plan from dues and keeps the card", async () => {
    const b = await loadTrainingBilling({ subscriptions: list([dues, training]), subscriptionSchedules: list([]) }, db(), "cus", "u");
    expect([...b.ids]).toEqual(["sub_pt"]);
    expect(b).toMatchObject({ live: ["sub_pt"], keepCards: true });
  });
  it("finds a plan that has not billed yet", async () => {
    const b = await loadTrainingBilling({ subscriptions: list([dues]), subscriptionSchedules: list([{ id: "sched", status: "not_started", subscription: null, metadata: { type: "pt_payment_plan" } }]) }, db(), "cus", "u");
    expect(b).toMatchObject({ live: ["sched"], keepCards: true });
  });
  it("recognises an unlabelled older plan from the sold package", async () => {
    const b = await loadTrainingBilling({ subscriptions: list([dues, { ...dues, id: "sub_old" }]), subscriptionSchedules: list([]) }, db([{ stripe_subscription_id: "sub_old" }]), "cus", "u");
    expect(b.live).toEqual(["sub_old"]);
  });
  it("never protects the saved dues because a package points at it", async () => {
    const b = await loadTrainingBilling({ subscriptions: list([dues]), subscriptionSchedules: list([]) }, db([{ stripe_subscription_id: "sub_dues" }]), "cus", "u", ["sub_dues"]);
    expect(b).toMatchObject({ live: [], keepCards: false });
  });
  it("keeps the card while installments are unpaid, even if Stripe already ended the plan", async () => {
    const b = await loadTrainingBilling({ subscriptions: list([{ ...training, status: "canceled" }]), subscriptionSchedules: list([]) }, db([], [{ id: "i" }]), "cus", "u");
    expect(b).toMatchObject({ live: [], keepCards: true });
  });
  it("lets cards go when there is no training left to pay", async () => {
    const b = await loadTrainingBilling({ subscriptions: list([dues]), subscriptionSchedules: list([]) }, db(), "cus", "u");
    expect(b.keepCards).toBe(false);
  });
  it("stops rather than guessing when records cannot be read", async () => {
    await expect(loadTrainingBilling({}, db([], [], { message: "down" }), "cus", "u")).rejects.toThrow("could not be checked");
  });
  it("spots training bills in both Stripe shapes and leaves dues bills alone", () => {
    const b = { ids: new Set(["sub_pt"]), live: [], keepCards: true };
    expect(isTrainingInvoice({ parent: { subscription_details: { subscription: "sub_pt" } } }, b)).toBe(true);
    expect(isTrainingInvoice({ subscription: "sub_pt" }, b)).toBe(true);
    expect(isTrainingInvoice({ subscription: "sub_dues" }, b)).toBe(false);
  });
});
