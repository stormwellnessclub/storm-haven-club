import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Loader2, Wallet } from "lucide-react";
import { toast } from "sonner";
import { useAccountCredit, creditMoney } from "@/hooks/useAccountCredit";

const KIND_LABEL: Record<string, string> = {
  gift_card_load: "Added",
  spend: "Used",
  adjust: "Adjustment",
  refund: "Returned",
};

interface Props {
  userId: string | null | undefined;
  /** Staff view: adds a gift card to this client's account. */
  staff?: boolean;
  className?: string;
}

/** Storm credit balance, history, and "add a gift card code" box. */
export function StormCreditCard({ userId, staff, className }: Props) {
  const qc = useQueryClient();
  const { data, isLoading } = useAccountCredit(userId);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  const addCode = async () => {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed || !userId) return;
    setBusy(true);
    const { data: res, error } = await supabase.rpc("load_gift_card_to_credit", {
      p_code: trimmed,
      p_user_id: staff ? userId : null,
    });
    setBusy(false);
    const r = res as any;
    if (error || !r?.success) {
      toast.error(r?.error || error?.message || "Couldn't add that gift card.");
      return;
    }
    toast.success(`${creditMoney(r.added_cents)} added to Storm credit`);
    setCode("");
    qc.invalidateQueries({ queryKey: ["account-credit", userId] });
  };

  const visible = (data?.rows ?? []).filter((r) => r.status !== "released");

  return (
    <Card className={className}>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Wallet className="h-4 w-4 text-primary" /> Storm credit
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div>
          <div className="text-2xl font-semibold">{isLoading ? "…" : creditMoney(data?.balanceCents ?? 0)}</div>
          <p className="text-xs text-muted-foreground">
            Works like money for class passes and class packages. It's applied automatically at checkout.
          </p>
        </div>
        <div className="flex gap-2">
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Gift card code, e.g. STORM-XXXX-XXXX"
            aria-label="Gift card code"
            onKeyDown={(e) => e.key === "Enter" && addCode()}
          />
          <Button onClick={addCode} disabled={busy || !code.trim()}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Add"}
          </Button>
        </div>
        {visible.length > 0 && (
          <ul className="divide-y text-sm">
            {visible.slice(0, 8).map((r) => (
              <li key={r.id} className="flex justify-between py-1.5">
                <span>
                  {KIND_LABEL[r.kind] ?? r.kind}
                  {r.description ? ` · ${r.description}` : ""}
                  {r.status === "pending" ? " (checkout in progress)" : ""}
                  <span className="block text-xs text-muted-foreground">{new Date(r.created_at).toLocaleDateString()}</span>
                </span>
                <span className={r.amount_cents < 0 ? "text-muted-foreground" : "font-medium"}>
                  {r.amount_cents < 0 ? "−" : "+"}{creditMoney(Math.abs(r.amount_cents))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

/** One-line notice shown near buy buttons when the shopper has credit. */
export function StormCreditNotice({ userId, className }: { userId: string | null | undefined; className?: string }) {
  const { data } = useAccountCredit(userId);
  if (!data || data.balanceCents <= 0) return null;
  return (
    <p className={className ?? "rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-sm"}>
      You have <strong>{creditMoney(data.balanceCents)}</strong> in Storm credit. It will be taken off at checkout.
    </p>
  );
}
