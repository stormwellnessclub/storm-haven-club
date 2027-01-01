// @vitest-environment node
import { readFileSync } from "node:fs";
import ts from "typescript";
import { describe, expect, it, vi } from "vitest";
import { getInvoiceSubscriptionId } from "../_shared/stripeInvoice.ts";
import { isTrainingInvoice, loadTrainingBilling } from "../_shared/trainingPlanBilling.ts";

// Runs the actual handlers in isolation. No network or Stripe calls.
const source = readFileSync(new URL("./index.ts", import.meta.url), "utf8");
const start = source.indexOf("      case 'deactivate_member': {");
const end = source.indexOf("      case 'create_guest_payment_link': {", start);
const code = ts.transpileModule(`async function run(d) {
 const {action,body,user,stripe,supabase,corsHeaders,logStep,assertStaff,getInvoiceSubscriptionId,isTrainingInvoice,loadTrainingBilling}=d;
 switch(action){${source.slice(start, end)}}
}`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
const run = new Function(`${code}; return run;`)();

function fixture({ training = true, open = training } = {}) {
  const pt = { id: "sub_pt", status: "active", metadata: { type: "pt_payment_plan" }, items: { data: [] } };
  const stray = { id: "sub_stray", status: "active", metadata: {}, items: { data: [] } };
  const invoices = [{ id: "in_dues", status: "open", subscription: "sub_stray" }, { id: "in_pt", status: "open", subscription: "sub_pt" }];
  const stripe = {
    subscriptions: {
      cancel: vi.fn(async () => ({})),
      list: vi.fn(async (q: any) => ({ has_more: false, data: q.status === "past_due" ? [] : training ? [stray, pt] : [stray] })),
    },
    subscriptionSchedules: { list: vi.fn(async () => ({ data: [], has_more: false })) },
    invoices: { list: vi.fn(async (q: any) => ({ data: q.status === "open" ? invoices : [] })), del: vi.fn(), voidInvoice: vi.fn() },
    paymentMethods: { list: vi.fn(async () => ({ data: [{ id: "pm" }] })), detach: vi.fn() },
  };
  const member = { user_id: "u", stripe_customer_id: "cus", stripe_subscription_id: "sub_dues", annual_fee_subscription_id: "sub_fee" };
  const supabase = {
    from: (t: string) => {
      const data = t === "members" ? member : t === "user_roles" ? [{ role: "admin" }] : t === "pt_payment_plan_installments" && open ? [{ id: "i" }] : [];
      const q: any = { select: () => q, eq: () => q, in: () => q, limit: () => q, update: () => q, insert: () => q, single: async () => ({ data: member, error: null }), then: (ok: any, no: any) => Promise.resolve({ data, error: null }).then(ok, no) };
      return q;
    },
  };
  const call = async (action: string) => (await run({ action, body: { memberId: "m" }, user: { id: "staff" }, stripe, supabase, corsHeaders: {}, logStep: vi.fn(), assertStaff: vi.fn(), getInvoiceSubscriptionId, isTrainingInvoice, loadTrainingBilling })).json();
  return { stripe, call };
}

describe("ending a membership", () => {
  it("stops dues, initiation fee and stray billing but keeps the training plan, its bill and the card", async () => {
    const f = fixture();
    const res = await f.call("deactivate_member");
    expect(f.stripe.subscriptions.cancel.mock.calls.flat()).toEqual(["sub_dues", "sub_fee", "sub_stray"]);
    expect(f.stripe.invoices.voidInvoice.mock.calls.flat()).toEqual(["in_dues"]);
    expect(f.stripe.paymentMethods.detach).not.toHaveBeenCalled();
    expect(res).toMatchObject({ success: true, keptTrainingPlans: ["sub_pt"], keptCardsForTraining: true });
  });
  it("still removes the card when there is no training plan", async () => {
    const f = fixture({ training: false });
    await f.call("deactivate_member");
    expect(f.stripe.paymentMethods.detach).toHaveBeenCalledWith("pm");
  });
  it("cancels nothing when training cannot be checked", async () => {
    const f = fixture();
    f.stripe.subscriptionSchedules.list.mockRejectedValueOnce(new Error("Stripe unavailable"));
    await expect(f.call("deactivate_member")).rejects.toThrow("Stripe unavailable");
    expect(f.stripe.subscriptions.cancel).not.toHaveBeenCalled();
  });
  it("cleanup after a cancellation keeps the training bill and card", async () => {
    const f = fixture();
    await f.call("cleanup_cancelled_member_billing");
    expect(f.stripe.invoices.voidInvoice.mock.calls.flat()).toEqual(["in_dues"]);
    expect(f.stripe.paymentMethods.detach).not.toHaveBeenCalled();
  });
});
