import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { format, parseISO } from "date-fns";
import { fetchLedgerEntries } from "@/lib/revenueLedger";
import { LoadError } from "@/components/admin/LoadError";

interface Props {
  dateRange: { start: Date; end: Date };
  filters: Record<string, string | boolean>;
}

const fmt = (cents: number) => (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
const TENDER: Record<string, string> = { card: "Card", cash: "Cash", check: "Check", account: "Account", clover: "Clover" };

/** Personal training money, read only from the revenue record (AGENTS.md). */
export function PtSalesReport({ dateRange }: Props) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["pt-sales-ledger", dateRange.start.toISOString(), dateRange.end.toISOString()],
    queryFn: async () => {
      const rows = (await fetchLedgerEntries(dateRange.start, dateRange.end)).filter((r) => r.area === "pt");
      const byMonth = new Map<string, { key: string; payments: number; refunds: number; refundCents: number; net: number; fee: number }>();
      for (const r of rows) {
        const key = r.business_date.slice(0, 7);
        const m = byMonth.get(key) ?? { key, payments: 0, refunds: 0, refundCents: 0, net: 0, fee: 0 };
        if (r.net_cents < 0) { m.refunds += 1; m.refundCents += r.net_cents; } else m.payments += 1;
        m.net += r.net_cents;
        m.fee += r.fee_cents;
        byMonth.set(key, m);
      }
      const months = [...byMonth.values()].sort((a, b) => a.key.localeCompare(b.key));
      const total = months.reduce((s, m) => ({ net: s.net + m.net, fee: s.fee + m.fee, payments: s.payments + m.payments, refundCents: s.refundCents + m.refundCents }), { net: 0, fee: 0, payments: 0, refundCents: 0 });
      return { rows: [...rows].reverse(), months, total };
    },
  });

  if (isLoading) return <Skeleton className="h-64 w-full" />;
  if (error) return <LoadError what="personal training sales" onRetry={() => refetch()} />;
  const d = data!;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          ["Training sales", fmt(d.total.net)],
          ["Payments", String(d.total.payments)],
          ["Refunds", fmt(-d.total.refundCents)],
          ["Card fees", fmt(d.total.fee)],
        ].map(([label, value]) => (
          <Card key={label}><CardContent className="p-4"><p className="text-sm text-muted-foreground">{label}</p><p className="text-2xl font-bold">{value}</p></CardContent></Card>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        From the revenue record: training packs, sessions, payment-plan installments and down payments, by card, cash or check.
        Training sales are after refunds and before card fees.
      </p>

      <Card>
        <CardHeader><CardTitle>By month</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Month</TableHead><TableHead className="text-right">Payments</TableHead><TableHead className="text-right">Refunds</TableHead><TableHead className="text-right">Training sales</TableHead></TableRow></TableHeader>
            <TableBody>
              {d.months.length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-8">No training payments in these dates.</TableCell></TableRow>}
              {d.months.map((m) => (
                <TableRow key={m.key}>
                  <TableCell>{format(parseISO(`${m.key}-01`), "MMM yyyy")}</TableCell>
                  <TableCell className="text-right">{m.payments}</TableCell>
                  <TableCell className="text-right">{m.refunds ? fmt(-m.refundCents) : "—"}</TableCell>
                  <TableCell className="text-right font-medium">{fmt(m.net)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Every training payment ({d.rows.length})</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>What</TableHead><TableHead>Paid by</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader>
            <TableBody>
              {d.rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="whitespace-nowrap">{format(parseISO(r.business_date), "MMM d, yyyy")}</TableCell>
                  <TableCell className="max-w-md truncate">{r.label || r.description || "Personal training"}{r.estimated ? " (estimated split)" : ""}</TableCell>
                  <TableCell>{TENDER[r.tender] ?? r.tender}</TableCell>
                  <TableCell className={`text-right ${r.net_cents < 0 ? "text-destructive" : ""}`}>{fmt(r.net_cents)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
