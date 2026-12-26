import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { usePaymentFailure } from "./usePaymentFailure";

vi.mock("sonner", () => ({ toast: { custom: vi.fn(), dismiss: vi.fn() } }));
afterEach(() => { cleanup(); vi.clearAllMocks(); vi.useRealTimers(); });

describe("staff payment failure visibility", () => {
  it("gives staff ten seconds for the floating notice", () => {
    const { result } = renderHook(() => usePaymentFailure());
    act(() => result.current.showFailure("Your card was declined."));
    expect(toast.custom).toHaveBeenCalledWith(expect.any(Function), expect.objectContaining({ duration: 10_000, position: "top-center" }));
  });
  it("keeps the inline reason beyond the floating notice until dismissed or another attempt", () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => usePaymentFailure());
    act(() => result.current.showFailure("Your card was declined."));
    act(() => vi.advanceTimersByTime(15_000));
    expect(result.current.failure).toBe("Your card was declined.");
    act(() => result.current.clearFailure());
    expect(result.current.failure).toBeNull();
    expect(toast.dismiss).toHaveBeenCalled();
  });
});