import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  dollarsToCents, estimateContractBalance, OUTCOMES, REFUND_METHODS,
  type CancellationRecord, type Outcome, type RefundMethod,
} from "@/lib/cancellationRecords";

export interface CancelledMemberForRecord {
  id: string;
  name: string;
  membership_type: string | null;
  membership_start_date: string;
  gender: string | null;
  paidYearUpfront: boolean;
  records_cancelled_at: string | null;
  unpaid_bills_cents: number;
  unpaidDuesPeriods: string[];
  record: CancellationRecord | null;
}

const money = (c: number) => (c / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
const typed = (c: number | undefined) => (c ? (c / 100).toFixed(2) : "");
const detroitDay = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Detroit" }).format(new Date(iso));

/** Staff mark how a cancelled membership ended. Records only: no charge, refund or email. */
export function CancellationRecordDialog({ member, onClose, onSaved }: {
  member: CancelledMemberForRecord;
  onClose: () => void;
  onSaved: () => void;
}) {
  const r = member.record;
  const [outcome, setOutcome] = useState<Outcome | "">(r?.outcome ?? "");
  const [leftOn, setLeftOn] = useState(r?.left_on ?? (member.records_cancelled_at ? detroitDay(member.records_cancelled_at) : ""));
  const [balance, setBalance] = useState(typed(r?.contract_balance_cents));
  const [refund, setRefund] = useState(typed(r?.refund_cents));
  const [method, setMethod] = useState<RefundMethod | "">(r?.refund_method ?? "");
  const [refundedOn, setRefundedOn] = useState(r?.refunded_on ?? "");
  const [note, setNote] = useState(r?.note ?? "");

  const broke = outcome === "broke_contract";
  const freezes = useQuery({
    queryKey: ["cancelled-member-freezes", member.id],
    enabled: broke,
    queryFn: async () => {
      const { data, error } = await supabase.from("member_freezes")
        .select("status, actual_start_date, actual_end_date, requested_start_date, requested_end_date")
        .eq("member_id", member.id);
      if (error) throw error;
      return data ?? [];
    },
  });
  const estimate = broke && leftOn && freezes.data
    ? estimateContractBalance({
        startISO: member.membership_start_date, leftISO: leftOn, freezes: freezes.data,
        membershipType: member.membership_type, gender: member.gender,
        paidYearUpfront: member.paidYearUpfront, unpaidDuesPeriods: member.unpaidDuesPeriods,
      })
    : null;

  const balanceCents = broke ? dollarsToCents(balance) : 0;
  const refundCents = dollarsToCents(refund);
  const problem = !outcome ? "Choose what happened."
    : balanceCents === null || refundCents === null ? "Enter amounts as dollars, like 300 or 300.50."
    : refundCents > 0 && !method ? "Choose how the refund was sent." : null;

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("member_cancellation_records").upsert({
        member_id: member.id,
        outcome: outcome as Outcome,
        left_on: leftOn || null,
        contract_balance_cents: balanceCents ?? 0,
        refund_cents: refundCents ?? 0,
        refund_method: refundCents ? method || null : null,
        refunded_on: refundCents ? refundedOn || null : null,
        note: note.trim() || null,
      }, { onConflict: "member_id" });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Saved. Nobody was charged or emailed."); onSaved(); onClose(); },
    onError: (e: Error) => toast.error(e.message || "Could not save"),
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>How did {member.name}'s membership end?</DialogTitle>
          <DialogDescription>For your records and reports. Nobody is charged, refunded or emailed, and the member can't see this.</DialogDescription>
        </DialogHeader>
        <div className="space-y-5">
          <RadioGroup value={outcome} onValueChange={(v) => setOutcome(v as Outcome)}>
            {(Object.keys(OUTCOMES) as Outcome[]).map((k) => (
              <div key={k} className="flex items-start gap-3">
                <RadioGroupItem value={k} id={`outcome-${k}`} className="mt-1" />
                <Label htmlFor={`outcome-${k}`} className="cursor-pointer font-normal">
                  <span className="font-medium">{OUTCOMES[k].label}</span>
                  <span className="block text-xs text-muted-foreground">{OUTCOMES[k].help}</span>
                </Label>
              </div>
            ))}
          </RadioGroup>

          <div className="space-y-1.5">
            <Label htmlFor="left-on">Date they left</Label>
            <Input id="left-on" type="date" value={leftOn} onChange={(e) => setLeftOn(e.target.value)} />
          </div>

          {broke && (
            <div className="space-y-2 rounded-md border p-3">
              <p className="text-sm">Unpaid bills already on record: <span className="font-medium">{money(member.unpaid_bills_cents)}</span></p>
              <Label htmlFor="contract-balance">Amount owed for the months left</Label>
              <Input id="contract-balance" inputMode="decimal" placeholder="0.00" value={balance} onChange={(e) => setBalance(e.target.value)} />
              {!leftOn ? <p className="text-xs text-muted-foreground">Enter the date they left to see an estimate.</p>
                : freezes.isError ? <p className="text-xs text-destructive">Could not load freezes, so there is no estimate.</p>
                : freezes.isLoading ? <p className="text-xs text-muted-foreground">Working out an estimate…</p>
                : estimate && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span>
                      {member.paidYearUpfront ? "This member was on yearly dues, so no monthly estimate." :
                        `Estimate: ${estimate.months} ${estimate.months === 1 ? "month" : "months"} not yet billed × ${money(estimate.monthlyCents)} = ${money(estimate.cents)}. Contract ends ${format(parseISO(estimate.endISO), "MMM d, yyyy")}. Uses today's listed price, before card fees.`}
                    </span>
                    {estimate.cents > 0 && <Button type="button" size="sm" variant="outline" onClick={() => setBalance(typed(estimate.cents))}>Use estimate</Button>}
                  </div>
                )}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="refund">Refunded (if any)</Label>
              <Input id="refund" inputMode="decimal" placeholder="0.00" value={refund} onChange={(e) => setRefund(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="refund-method">Sent by</Label>
              <Select value={method} onValueChange={(v) => setMethod(v as RefundMethod)}>
                <SelectTrigger id="refund-method"><SelectValue placeholder="Choose" /></SelectTrigger>
                <SelectContent>
                  {Object.entries(REFUND_METHODS).map(([k, label]) => <SelectItem key={k} value={k}>{label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="refunded-on">Refund date</Label>
              <Input id="refunded-on" type="date" value={refundedOn} onChange={(e) => setRefundedOn(e.target.value)} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cancel-note">Note</Label>
            <Textarea id="cancel-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" />
          </div>
        </div>
        <DialogFooter className="items-center gap-2">
          {outcome && problem && <p className="mr-auto text-xs text-destructive">{problem}</p>}
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button disabled={!!problem || save.isPending} onClick={() => save.mutate()}>{save.isPending ? "Saving…" : "Save"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
