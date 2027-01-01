import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ tables: {} as Record<string, any[]>, fail: "", saved: [] as any[] }));
vi.mock("@/components/admin/AdminLayout", () => ({ AdminLayout: ({ children }: any) => <>{children}</> }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (t: string) => {
      const q: any = new Proxy({}, {
        get: (_, k) => k === "then"
          ? (ok: any) => ok(state.fail === t ? { data: null, error: new Error("lookup failed") } : { data: state.tables[t] ?? [], error: null })
          : k === "upsert" ? (row: any) => { state.saved.push(row); return q; } : () => q,
      });
      return q;
    },
  },
}));
import CancelledMembers from "./CancelledMembers";

const person = (id: string, first_name: string) => ({
  id, first_name, last_name: "Test", email: `${id}@example.test`, phone: null, member_id: id, membership_type: "Gold Membership",
  status: "cancelled", records_cancelled_at: null, records_cancelled_reason: null, records_collection_status: null,
  membership_start_date: "2026-02-09", gender: "female", billing_type: "monthly", is_founding_member: false,
});
const show = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter><CancelledMembers /></MemoryRouter>
  </QueryClientProvider>);

beforeEach(() => {
  state.fail = ""; state.saved = [];
  state.tables = {
    members: [person("a", "Ana"), person("b", "Bea")],
    billing_arrears: [{ member_id: "a", billing_type: "membership_dues", period_start: "2026-05-09", amount_due_cents: 25000, amount_paid_cents: 0 }],
    member_cancellation_records: [{ member_id: "b", outcome: "broke_contract", left_on: "2026-06-01", contract_balance_cents: 200000, refund_cents: 0, refund_method: null, refunded_on: null, note: null }],
    member_freezes: [],
  };
});
afterEach(cleanup);

it("counts only marked members as owing and lists the rest to mark", async () => {
  show();
  expect(await screen.findByText("$2,000.00")).toBeInTheDocument();
  expect(screen.getByText("$250.00 in unpaid bills, not in the total")).toBeInTheDocument();
  expect(screen.getByText("Ana Test")).toBeInTheDocument();
  expect(screen.queryByText("Bea Test")).not.toBeInTheDocument();
});

it("marks a broken contract using the estimate", async () => {
  show();
  fireEvent.click(await screen.findByRole("button", { name: "Mark" }));
  const box = within(await screen.findByRole("dialog"));
  expect(box.getByRole("button", { name: "Save" })).toBeDisabled();
  fireEvent.click(box.getByRole("radio", { name: /Broke contract/ }));
  fireEvent.change(box.getByLabelText("Date they left"), { target: { value: "2026-06-01" } });
  fireEvent.click(await box.findByRole("button", { name: "Use estimate" }));
  fireEvent.click(box.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(state.saved).toHaveLength(1));
  expect(state.saved[0]).toMatchObject({ member_id: "a", outcome: "broke_contract", left_on: "2026-06-01", contract_balance_cents: 200000, refund_cents: 0, refund_method: null });
});

it("drops the contract amount when the mark changes, and needs a refund method", async () => {
  show();
  fireEvent.click(await screen.findByRole("button", { name: "Mark" }));
  const box = within(await screen.findByRole("dialog"));
  fireEvent.click(box.getByRole("radio", { name: /Broke contract/ }));
  fireEvent.change(box.getByLabelText("Amount owed for the months left"), { target: { value: "900" } });
  fireEvent.click(box.getByRole("radio", { name: /We released them/ }));
  fireEvent.change(box.getByLabelText("Refunded (if any)"), { target: { value: "300" } });
  expect(box.getByText("Choose how the refund was sent.")).toBeInTheDocument();
  fireEvent.change(box.getByLabelText("Refunded (if any)"), { target: { value: "" } });
  fireEvent.click(box.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(state.saved).toHaveLength(1));
  expect(state.saved[0]).toMatchObject({ outcome: "released", contract_balance_cents: 0 });
});

it("says so instead of showing $0 when a lookup fails", async () => {
  state.fail = "billing_arrears";
  show();
  expect(await screen.findByText(/nothing below is accurate/)).toBeInTheDocument();
  expect(screen.queryByText("$0.00")).not.toBeInTheDocument();
});
