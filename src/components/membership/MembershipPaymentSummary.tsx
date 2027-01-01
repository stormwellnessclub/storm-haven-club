import { authorizedPaymentSummary, type AuthorizedPaymentSummary } from "@/lib/membershipEstimate";

const money = (amount: number) => amount.toLocaleString("en-US", { style: "currency", currency: "USD" });

/** The itemized rows, shared by the application and the staff applicant record. */
export function PaymentSummaryRows({ summary }: { summary: AuthorizedPaymentSummary }) {
  const rows = [
    [summary.founding ? "Annual membership dues, paid in advance" : "First month’s membership dues", summary.dues],
    ["Dues processing fee", summary.duesProcessing],
    ["Initiation Fee", summary.annualFee],
    ["Initiation Fee processing", summary.feeProcessing],
  ] as const;
  return (
    <dl className="mt-4 space-y-3 text-sm">
      <div className="flex justify-between gap-4"><dt>Selected membership</dt><dd className="shrink-0">{summary.tier}</dd></div>
      {rows.map(([label, amount]) => <div key={label} className="flex justify-between gap-4"><dt>{label}</dt><dd className="shrink-0 tabular-nums">{money(amount)}</dd></div>)}
      <div className="flex justify-between gap-4 border-t border-border pt-3 font-semibold"><dt>Total initial amount upon approval</dt><dd className="tabular-nums">{money(summary.initialTotal)}</dd></div>
      <div className="flex justify-between gap-4 border-t border-border pt-3"><dt>{summary.recurringDuesFrequency === "yearly" ? "Then every year" : "Then every month"}</dt><dd className="shrink-0 tabular-nums">{money(summary.recurringDues)}</dd></div>
      <div className="flex justify-between gap-4"><dt>Initiation Fee, charged every year</dt><dd className="shrink-0 tabular-nums">{money(summary.recurringAnnualFee)}</dd></div>
      <div className="flex justify-between gap-4"><dt>Initial membership commitment</dt><dd className="shrink-0">12 months</dd></div>
    </dl>
  );
}

export function MembershipPaymentSummary({ plan, gender, founding }: { plan: string; gender: string; founding: boolean }) {
  if (!plan) return null;
  const summary = authorizedPaymentSummary(plan, gender, founding);
  if (!summary) return <p className="mt-6 text-sm text-muted-foreground">{!gender ? "Select Women or Men in Personal Information to view your payment summary." : "This membership tier is not available for your selection."}</p>;
  return (
    <section aria-label="Membership & Payment Summary" className="mt-6 border-t border-border pt-6">
      <h3 className="font-serif text-2xl">Membership &amp; Payment Summary</h3>
      <PaymentSummaryRows summary={summary} />
      <p className="mt-4 text-sm leading-relaxed text-muted-foreground">Recurring amounts include processing. The Initiation Fee is charged every year, separately from dues.</p>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Your card is saved without a charge when you apply. Authorized membership charges are processed only upon approval, through the existing activation process.</p>
    </section>
  );
}
