import { membershipEstimate } from "@/lib/membershipEstimate";

const money = (amount: number) => amount.toLocaleString("en-US", { style: "currency", currency: "USD" });

export function MembershipPaymentSummary({ plan, gender, founding }: { plan: string; gender: string; founding: boolean }) {
  if (!plan) return null;
  const estimate = membershipEstimate(plan, gender, founding);
  if (!estimate) return <p className="mt-6 text-sm text-muted-foreground">{!gender ? "Select Women or Men in Personal Information to view your payment summary." : "This membership tier is not available for your selection."}</p>;
  const rows = [
    [founding ? "Annual membership dues, paid in advance" : "First month’s membership dues", estimate.dues],
    ["Dues processing fee", estimate.duesProcessing],
    ["Initiation / annual fee", estimate.annualFee],
    ["Initiation / annual fee processing", estimate.feeProcessing],
  ] as const;
  return (
    <section aria-label="Membership payment summary" className="mt-6 border-t border-border pt-6">
      <h3 className="font-serif text-2xl">Membership payment summary</h3>
      <dl className="mt-4 space-y-3 text-sm">
        {rows.map(([label, amount]) => <div key={label} className="flex justify-between gap-4"><dt>{label}</dt><dd className="shrink-0 tabular-nums">{money(amount)}</dd></div>)}
        <div className="flex justify-between gap-4 border-t border-border pt-3 font-semibold"><dt>Initial payments total</dt><dd className="tabular-nums">{money(estimate.initialTotal)}</dd></div>
      </dl>
      <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{founding ? `Annual dues: ${money(estimate.duesTotal)} including processing.` : `Monthly installments: ${money(estimate.duesTotal)} including processing.`} Annual fee: {money(estimate.annualFeeTotal)} including processing, billed separately.</p>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Your card is saved without a charge when you apply. Authorized membership charges are processed only upon approval, through the existing activation process.</p>
    </section>
  );
}