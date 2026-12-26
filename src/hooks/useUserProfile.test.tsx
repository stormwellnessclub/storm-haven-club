import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
import { useUserProfile } from "./useUserProfile";

const user = vi.hoisted(() => ({ id: "u1", email: "member@example.test" }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user, authReady: true }) }));
vi.mock("@/integrations/supabase/client", () => {
  const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: { user_id: "u1", first_name: "Test" }, error: null }) };
  return { supabase: { from: () => q, rpc: async () => ({ data: { member_id: "m1", onboarding_complete: true, signed: false, history: [], current: { id: "v1" } }, error: null }) } };
});

it("returns the same profile object on every render, so member forms are not reset while typing", async () => {
  const client = new QueryClient();
  const { result, rerender } = renderHook(() => useUserProfile(), {
    wrapper: ({ children }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>,
  });
  await waitFor(() => expect(result.current.profile?.membership_agreement_signed).toBe(true));
  const first = result.current.profile;
  rerender();
  expect(result.current.profile).toBe(first);
});
