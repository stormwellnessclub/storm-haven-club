import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import GutReset from "./GutReset";

const h = vi.hoisted(() => ({ user: null as null | { id: string; email: string }, rows: {} as Record<string, unknown> }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: h.user, authReady: true }) }));
vi.mock("@/components/Layout", () => ({ Layout: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }));
vi.mock("@/integrations/supabase/client", () => {
  const from = (table: string) => {
    const result = { data: h.rows[table], error: null };
    const q: Record<string, unknown> = { then: (ok: (v: unknown) => void) => Promise.resolve(result).then(ok) };
    for (const m of ["select", "eq", "gte", "order", "maybeSingle"]) q[m] = () => q;
    return q;
  };
  return { supabase: { from, rpc: async () => ({ data: h.rows.agreement, error: null }), functions: { invoke: vi.fn() } } };
});

const user = { id: "u1", email: "login@example.test" };
beforeEach(() => {
  for (const name of ["ResizeObserver", "IntersectionObserver"]) vi.stubGlobal(name, class { observe() {} unobserve() {} disconnect() {} });
  h.user = null;
  h.rows = {
    gut_reset_sessions: [{ id: "s1", start_date: "2099-01-11", length_days: 5, capacity: null, spots_taken: 0, status: "scheduled", notes: null }],
    profiles: { user_id: "u1", first_name: "Test", last_name: "Member", email: "member@example.test", phone: "3135550100" },
    agreement: { member_id: "m1", onboarding_complete: true, signed: false, history: [], current: { id: "v1" } },
  };
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const mount = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<HelmetProvider><QueryClientProvider client={client}><MemoryRouter><GutReset /></MemoryRouter></QueryClientProvider></HelmetProvider>);
  return client;
};
const openForm = async () => fireEvent.click(await screen.findByRole("button", { name: /\$265/ }));
const field = (label: string | RegExp) => screen.getByLabelText<HTMLInputElement>(label);

it("opens for a signed-in member with their details filled in", async () => {
  h.user = user; mount(); await openForm();
  await waitFor(() => expect(field("Full name").value).toBe("Test Member"));
  expect(field("Email").value).toBe("member@example.test");
  expect(field(/Phone/).value).toBe("3135550100");
});

it("keeps what the visitor typed, even a cleared field, when account details reload", async () => {
  h.user = user; const client = mount(); await openForm();
  await waitFor(() => expect(field("Full name").value).toBe("Test Member"));
  fireEvent.change(field("Full name"), { target: { value: "A Friend" } });
  fireEvent.change(field(/Phone/), { target: { value: "" } });
  h.rows.profiles = { user_id: "u1", first_name: "Changed", last_name: "Name", email: "new@example.test", phone: "3135550199" };
  await client.invalidateQueries({ queryKey: ["user-profile"] });
  await waitFor(() => expect(field("Email").value).toBe("new@example.test"));
  expect(field("Full name").value).toBe("A Friend");
  expect(field(/Phone/).value).toBe("");
});

it("opens with empty fields when signed out", async () => {
  mount(); await openForm();
  expect(field("Full name").value).toBe("");
  expect(field("Email").value).toBe("");
});
