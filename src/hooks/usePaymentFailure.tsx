import { useCallback, useId, useState } from "react";
import { toast } from "sonner";
import { PaymentFailureNotice } from "@/components/admin/PaymentFailureNotice";

export const PAYMENT_FAILURE_DURATION_MS = 10_000;

/** Only presentation: never retries a charge or changes its result. */
export function usePaymentFailure() {
  const id = useId();
  const [failure, setFailure] = useState<string | null>(null);
  const clearFailure = useCallback(() => {
    setFailure(null);
    toast.dismiss(id);
  }, [id]);
  const showFailure = useCallback((message: string) => {
    setFailure(message);
    toast.custom(() => <PaymentFailureNotice message={message} onDismiss={clearFailure} floating />, {
      id, position: "top-center", duration: PAYMENT_FAILURE_DURATION_MS,
    });
  }, [id, clearFailure]);
  return { failure, showFailure, clearFailure };
}