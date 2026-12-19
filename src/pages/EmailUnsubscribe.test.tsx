import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import EmailUnsubscribe from "./EmailUnsubscribe";
const invoke = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke } } }));
afterEach(() => { cleanup(); vi.resetAllMocks(); });
const mount = (url = "/unsubscribe?e=club@example.invalid&t=test-signature") => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter initialEntries={[url]}><EmailUnsubscribe /></MemoryRouter></QueryClientProvider>);
it("checks preference without unsubscribing on page load", async () => {
  invoke.mockResolvedValue({ data: { valid: true, unsubscribed: false }, error: null }); mount();
  await screen.findByRole("button", { name: /^Unsubscribe$/ });
  expect(invoke).toHaveBeenCalledTimes(1);
  expect(invoke.mock.calls[0][1].body.action).toBe("status");
});
it("saves only on click and supports explicit resubscribe", async () => {
  invoke.mockImplementation((_name, { body }) => Promise.resolve({ data: { valid: true, unsubscribed: body.action === "unsubscribe" }, error: null })); mount();
  fireEvent.click(await screen.findByRole("button", { name: /^Unsubscribe$/ }));
  await screen.findByRole("heading", { name: "You've been unsubscribed" });
  fireEvent.click(screen.getByRole("button", { name: /^Resubscribe$/ }));
  await screen.findByRole("heading", { name: "Unsubscribe from our emails?" });
  expect(invoke.mock.calls.map(c => c[1].body.action)).toEqual(["status", "unsubscribe", "resubscribe"]);
});
it("never reports success after a failed save", async () => {
  invoke.mockResolvedValueOnce({ data: { valid: true, unsubscribed: false }, error: null }).mockResolvedValue({ data: null, error: new Error("offline") }); mount();
  fireEvent.click(await screen.findByRole("button", { name: /^Unsubscribe$/ }));
  await screen.findByRole("alert");
  expect(screen.queryByRole("heading", { name: "You've been unsubscribed" })).toBeNull();
});
it("invalid links cannot change any preference", () => {
  mount("/unsubscribe"); expect(invoke).not.toHaveBeenCalled();
  expect(screen.queryByRole("button")).toBeNull();
});
