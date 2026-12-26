import { AlertCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function PaymentFailureNotice({ message, onDismiss, floating = false }: {
  message: string | null;
  onDismiss: () => void;
  floating?: boolean;
}) {
  if (!message) return null;
  return (
    <div role="alert" data-testid={floating ? "payment-failure-notice" : "payment-failure-inline"}
      className={cn("flex gap-3 rounded-lg border-2 border-destructive bg-background p-4 text-foreground",
        floating && "w-[min(356px,calc(100vw-32px))] shadow-xl")}>
      <AlertCircle aria-hidden="true" className="mt-0.5 h-6 w-6 shrink-0 text-destructive" />
      <div className="min-w-0 flex-1">
        <p className="text-base font-semibold text-destructive">Payment not completed</p>
        <p className="mt-1 whitespace-pre-wrap break-words text-base leading-relaxed">{message}</p>
      </div>
      <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0"
        aria-label={floating ? "Dismiss payment notice" : "Dismiss payment error"} onClick={onDismiss}>
        <X aria-hidden="true" className="h-4 w-4" />
      </Button>
    </div>
  );
}