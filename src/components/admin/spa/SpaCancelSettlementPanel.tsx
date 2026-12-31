import { spaSettlementDone } from "@/lib/spaChangeRequests";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, RotateCcw, Wallet, CalendarClock } from "lucide-react";
import { toast } from "sonner";

const money = (c: number) => `$${(c / 100).toFixed(2)}`;

type Preview = {
  feePolicy?:boolean; feeRefundCents?:number; cancellationFeeCents?:number; feeProcessingCents?:number;
  success: boolean; error?: string; fullNotice: boolean; status: string; settled: any; packageSession: boolean;
  giftCardCents: number; paidCents: number; cardChargedCents: number; refundCents: number; feeKeptCents: number;
  creditCents: number; refundedCents?: number; cardLast4?: string | null; stripeLookupFailed?: boolean; canRefund: boolean; canCredit: boolean;
};

/**
 * Inline panel (no pop-up) for a paid spa appointment that is cancelled or about to be.
 * 24+ hours' notice: refund minus processing fees, keep as spa credit, or reschedule.
 * Under 24 hours: keep as spa credit, reschedule, charge per policy, or refund behind an override with a reason.
 */
export function SpaCancelSettlementPanel({ appointmentId, onCancel, onReschedule, onClose }: {
  appointmentId: string;
  /** Present while the appointment is still booked: cancels it before settling. */
  onCancel?: () => Promise<unknown>;
  onReschedule?: () => void;
  onClose?: () => void;
}) {
  const qc = useQueryClient();
  const [override, setOverride] = useState(false);
  const [reason, setReason] = useState("");
  const [notify, setNotify] = useState(true);
  const { data, isLoading } = useQuery({
    queryKey: ["spa-cancel-settlement", appointmentId],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("spa-cancel-settlement", { body: { appointmentId, action: "preview" } });
      if (error) throw error;
      return data as Preview;
    },
  });

  const settle = useMutation({
    mutationFn: async (action: "refund" | "credit" | "fee_refund" | "cancel_only") => {
      if (onCancel) await onCancel();
      if (action === "cancel_only") return { success: true, action };
      const { data, error } = await supabase.functions.invoke("spa-cancel-settlement", {
        body: { appointmentId, action, override, overrideReason: reason.trim() || undefined, notifyClient: notify },
      });
      if (error) throw error;
      if (!data?.success) throw new Error(typeof data?.error === "string" ? data.error : "Couldn't settle this cancellation.");
      return data;
    },
    onSuccess: (r: any) => {
      if (r.action === "refund"||r.action==='fee_refund') toast.success(`Cancelled. Refunded ${money(r.refundCents)} to the card.`);
      else if (r.action === "credit") toast.success(`Cancelled. Spa credit on file${r.credit_code ? ` (code ${r.credit_code})` : ""}.`);
      else toast.success("Appointment cancelled.");
      if (r.clientNotified) toast.success("Client was sent an email and text about it.");
      qc.invalidateQueries({ queryKey: ["spa-cancel-settlement", appointmentId] });
      qc.invalidateQueries({ queryKey: ["spa-cancel-settlements"] });
      qc.invalidateQueries({ queryKey: ["spa-change-requests"] });
      qc.invalidateQueries({ queryKey: ["spa-appointments"] });
      qc.invalidateQueries({ queryKey: ["admin-spa-appointments"] });
      onClose?.();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) return <div className="mt-2 text-xs text-muted-foreground flex items-center gap-1"><Loader2 className="h-3 w-3 animate-spin" />Checking payment…</div>;
  if (!data?.success) return <div className="mt-2 text-xs text-destructive">{data?.error ?? "Couldn't load payment details."}</div>;

  const s = data.settled;
  if (s && !spaSettlementDone(s)) {
    return <div role="status" className="mt-2 rounded-md border p-3 text-sm">Payment decision is still processing — refund or spa credit is not confirmed. Do not issue another payment decision.</div>;
  }
  if (s) {
    return (
      <div className="mt-2 rounded-md border bg-muted/40 p-2 text-xs">
        {s.choice === "refund"||s.choice==='fee_refund'
          ? <>Refunded {money(s.refund_cents)} to card ({money(s.fee_kept_cents)} fees kept; cancellation fee {money(s.cancellation_fee_cents ?? 0)}).</>
          : <>Kept as spa credit: {money(s.credit_cents)} on file.</>}
        {s.gift_card_restored_cents > 0 && <> Gift card balance put back: {money(s.gift_card_restored_cents)}.</>}
        {s.is_late_cancel && <> Late cancel{s.override_reason ? ` — override: "${s.override_reason}"` : ""}.</>}
        {s.client_notified_at && <> Client notified.</>}
      </div>
    );
  }

  const busy = settle.isPending;
  const late = !data.fullNotice;
  const hasMoney = data.canRefund || data.canCredit;
  const refundAllowed = data.canRefund && (!late || (override && reason.trim().length >= 3));

  return (
    <div className="mt-2 rounded-md border border-primary/30 bg-primary/5 p-3 text-xs space-y-2" onClick={(e) => e.stopPropagation()}>
      <p className="font-medium text-sm">
        {late
          ? (onCancel ? "Late cancel (less than 24 hours' notice)" : "Cancelled with less than 24 hours' notice")
          : (onCancel ? "Cancel with 24+ hours' notice" : "Needs a decision: cancelled with 24+ hours' notice")}
      </p>
      {late && hasMoney && <p className="text-muted-foreground">The $50 cancellation fee applies. Refund the remaining payment minus processing fees, or waive the policy with an override.</p>}
      {late && !hasMoney && !data.stripeLookupFailed && <p className="text-muted-foreground">The $50 cancellation fee applies.</p>}
      {!hasMoney && !data.stripeLookupFailed && !data.packageSession && <p className="text-muted-foreground">Nothing was paid on this booking, so there's nothing to refund or credit.</p>}
      <div className="text-muted-foreground space-y-0.5">
        {data.cardChargedCents > 0 && <p>Card paid {money(data.cardChargedCents)} · Refund {money(data.refundCents)} (keeps {money(data.feeKeptCents)} processing fee)</p>}
        {data.stripeLookupFailed && <p className="text-destructive">Couldn't check this card payment right now. Try again in a minute.</p>}
        {(data.refundedCents ?? 0) > 0 && <p>Already refunded to card: {money(data.refundedCents ?? 0)}</p>}
        {!data.stripeLookupFailed && (data.refundedCents ?? 0) === 0 && data.cardChargedCents === 0 && data.paidCents > 0 && <p>Paid {money(data.paidCents)} (not an online card payment, so it can be kept as credit)</p>}
        {data.giftCardCents > 0 && <p>Gift card used: {money(data.giftCardCents)} — goes back on the gift card either way.</p>}
        {data.packageSession && <p>Package session — returns to the client's package automatically.</p>}
      </div>
      {late && data.canRefund && (
        <div className="rounded border border-amber-500/40 bg-amber-500/5 p-2 space-y-2">
          <label className="flex items-center gap-2 font-medium">
            <Switch checked={override} onCheckedChange={setOverride} disabled={busy} />
            Override late-cancel policy (allow refund)
          </label>
          {override && (
            <Input
              value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} disabled={busy}
              placeholder="Reason, e.g. Client called Dec 1 to cancel" className="h-8 text-xs"
            />
          )}
        </div>
      )}
      <label className="flex items-start gap-2 text-muted-foreground">
        <Checkbox checked={notify} onCheckedChange={(v) => setNotify(v === true)} disabled={busy} className="mt-0.5" />
        <span>
          Email and text the client what they got (text only if they agreed to texts). They'll see, e.g.:{" "}
          {data.canRefund && <em>
            "{money(data.refundCents)} has been refunded to your card{data.cardLast4 ? ` ending ${data.cardLast4}` : ""}. Please allow 5–10 business days."
          </em>}
          {data.canRefund && data.canCredit && " or "}
          {data.canCredit && data.creditCents > 0 && <em>"{money(data.creditCents)} in spa credit is on your account for your next visit."</em>}
          {!hasMoney && <em>"Your appointment has been cancelled."</em>}
        </span>
      </label>
      <div className="flex flex-wrap gap-2">
        {late&&data.feePolicy&&<Button size="sm" disabled={busy||data.stripeLookupFailed} onClick={()=>settle.mutate('fee_refund')}>Keep $50 fee · Refund {money(data.feeRefundCents ?? 0)}</Button>}
        {data.canRefund && (
          <Button size="sm" disabled={busy || !refundAllowed} onClick={() => settle.mutate("refund")}>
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
        {onCancel && late && (data.canRefund || data.canCredit) && (
          <Button size="sm" variant="destructive" disabled={busy} onClick={() => settle.mutate("cancel_only")}>Cancel & charge per policy</Button>
        )}
        {onCancel && !data.canRefund && !data.canCredit && (
          <Button size="sm" variant="destructive" disabled={busy} onClick={() => settle.mutate("cancel_only")}>Cancel appointment</Button>
        )}
        {onClose && <Button size="sm" variant="ghost" disabled={busy} onClick={onClose}>Back</Button>}
      </div>
    </div>
  );
}
