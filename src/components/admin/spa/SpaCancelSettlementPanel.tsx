import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Loader2, RotateCcw, Wallet, CalendarClock } from "lucide-react";
import { toast } from "sonner";

const money = (c: number) => `$${(c / 100).toFixed(2)}`;

type Preview = {
  success: boolean; error?: string; fullNotice: boolean; status: string; settled: any; packageSession: boolean;
  giftCardCents: number; paidCents: number; cardChargedCents: number; refundCents: number; feeKeptCents: number;
  creditCents: number; refundedCents?: number; stripeLookupFailed?: boolean; canRefund: boolean; canCredit: boolean;
};

/**
 * Inline panel (no pop-up) for a spa appointment cancelled — or about to be cancelled — with 24+ hours' notice:
 * refund the card minus processing fees, keep the money on file as spa credit, or reschedule instead.
 */
export function SpaCancelSettlementPanel({ appointmentId, onCancel, onReschedule, onClose }: {
  appointmentId: string;
  /** Present while the appointment is still booked: cancels it before settling. */
  onCancel?: () => Promise<unknown>;
  onReschedule?: () => void;
  onClose?: () => void;
}) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["spa-cancel-settlement", appointmentId],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("spa-cancel-settlement", { body: { appointmentId, action: "preview" } });
      if (error) throw error;
      return data as Preview;
    },
  });

  const settle = useMutation({
    mutationFn: async (action: "refund" | "credit" | "cancel_only") => {
      if (onCancel) await onCancel();
      if (action === "cancel_only") return { success: true, action };
      const { data, error } = await supabase.functions.invoke("spa-cancel-settlement", { body: { appointmentId, action } });
      if (error) throw error;
      if (!data?.success) throw new Error(typeof data?.error === "string" ? data.error : "Couldn't settle this cancellation.");
      return data;
    },
    onSuccess: (r: any) => {
      if (r.action === "refund") toast.success(`Cancelled. Refunded ${money(r.refundCents)} to the card.`);
      else if (r.action === "credit") toast.success(`Cancelled. Spa credit on file${r.credit_code ? ` (code ${r.credit_code})` : ""}.`);
      else toast.success("Appointment cancelled.");
      qc.invalidateQueries({ queryKey: ["spa-cancel-settlement", appointmentId] });
      qc.invalidateQueries({ queryKey: ["spa-cancel-settlements"] });
      qc.invalidateQueries({ queryKey: ["admin-spa-appointments"] });
      onClose?.();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) return <div className="mt-2 text-xs text-muted-foreground flex items-center gap-1"><Loader2 className="h-3 w-3 animate-spin" />Checking payment…</div>;
  if (!data?.success) return <div className="mt-2 text-xs text-destructive">{data?.error ?? "Couldn't load payment details."}</div>;

  const s = data.settled;
  if (s) {
    return (
      <div className="mt-2 rounded-md border bg-muted/40 p-2 text-xs">
        {s.choice === "refund"
          ? <>Refunded {money(s.refund_cents)} to card ({money(s.fee_kept_cents)} processing fee kept).</>
          : <>Kept as spa credit: {money(s.credit_cents)} on file.</>}
        {s.gift_card_restored_cents > 0 && <> Gift card balance put back: {money(s.gift_card_restored_cents)}.</>}
      </div>
    );
  }

  const busy = settle.isPending;
  return (
    <div className="mt-2 rounded-md border border-primary/30 bg-primary/5 p-3 text-xs space-y-2" onClick={(e) => e.stopPropagation()}>
      <p className="font-medium text-sm">{onCancel ? "Cancel with 24+ hours' notice" : "Needs a decision: cancelled with 24+ hours' notice"}</p>
      <div className="text-muted-foreground space-y-0.5">
        {data.cardChargedCents > 0 && <p>Card paid {money(data.cardChargedCents)} · Refund {money(data.refundCents)} (keeps {money(data.feeKeptCents)} processing fee)</p>}
        {data.stripeLookupFailed && <p className="text-destructive">Couldn't check this card payment right now. Try again in a minute.</p>}
        {(data.refundedCents ?? 0) > 0 && <p>Already refunded to card: {money(data.refundedCents ?? 0)}</p>}
        {!data.stripeLookupFailed && (data.refundedCents ?? 0) === 0 && data.cardChargedCents === 0 && data.paidCents > 0 && <p>Paid {money(data.paidCents)} (not an online card payment, so it can be kept as credit)</p>}
        {data.giftCardCents > 0 && <p>Gift card used: {money(data.giftCardCents)} — goes back on the gift card either way.</p>}
        {data.packageSession && <p>Package session — returns to the client's package automatically.</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {data.canRefund && (
          <Button size="sm" disabled={busy} onClick={() => settle.mutate("refund")}>
            {busy ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <RotateCcw className="h-3 w-3 mr-1" />}
            {onCancel ? "Cancel & refund" : "Refund"} {money(data.refundCents)}
          </Button>
        )}
        {data.canCredit && (
          <Button size="sm" variant="outline" disabled={busy} onClick={() => settle.mutate("credit")}>
            <Wallet className="h-3 w-3 mr-1" />
            {onCancel ? "Cancel & keep credit" : "Keep as credit"}{data.paidCents > 0 ? ` ${money(data.paidCents)}` : ""}
          </Button>
        )}
        {onReschedule && (
          <Button size="sm" variant="outline" disabled={busy} onClick={onReschedule}>
            <CalendarClock className="h-3 w-3 mr-1" />Reschedule instead
          </Button>
        )}
        {onCancel && !data.canRefund && !data.canCredit && (
          <Button size="sm" variant="destructive" disabled={busy} onClick={() => settle.mutate("cancel_only")}>Cancel appointment</Button>
        )}
        {onClose && <Button size="sm" variant="ghost" disabled={busy} onClick={onClose}>Back</Button>}
      </div>
    </div>
  );
}
