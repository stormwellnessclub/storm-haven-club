import { act, cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AdminChargeWith3DS } from "./AdminChargeWith3DS";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke } } }));
vi.mock("@stripe/stripe-js", () => ({ loadStripe: () => Promise.resolve(null) }));
vi.mock("@stripe/react-stripe-js", () => ({ Elements: ({ children }: any) => children, useStripe: () => null, useElements: () => null }));
vi.mock("sonner", () => ({ toast: { custom: vi.fn(), dismiss: vi.fn() } }));
afterEach(() => { cleanup(); vi.clearAllMocks(); vi.useRealTimers(); });

it("does not close or retry a declined staff charge while staff read it", async () => {
  vi.useFakeTimers();
  invoke.mockResolvedValue({ data: { success: false, error: "Your card was declined." }, error: null });
  const onOpenChange = vi.fn();
  const onError = vi.fn();
  const onSuccess = vi.fn();
  await act(async () => {
    render(<AdminChargeWith3DS open onOpenChange={onOpenChange} stripeCustomerId="cus_simulated" amount={2500}
      description="Simulated staff charge" onError={onError} onSuccess={onSuccess} />);
  });
  expect(onError).toHaveBeenCalledWith("Your card was declined.");
  await act(async () => vi.advanceTimersByTime(12_000));
  expect(onOpenChange).not.toHaveBeenCalled();
  expect(onSuccess).not.toHaveBeenCalled();
  expect(invoke).toHaveBeenCalledTimes(1);
});