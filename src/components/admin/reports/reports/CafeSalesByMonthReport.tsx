import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Info, DollarSign, Receipt, Coffee } from "lucide-react";
import { format, parseISO } from "date-fns";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { fetchCafeMoney, fetchCafeTickets } from "@/lib/cafeSales";
import { LoadError } from "@/components/admin/LoadError";
import { clubDateStr } from "@/lib/clubTime";

interface Props {
  dateRange: { start: Date; end: Date };
  filters: Record<string, string | boolean>;
}

export function CafeSalesByMonthReport({ dateRange }: Props) {
  const startISO = dateRange.start.toISOString();
  const endISO = dateRange.end.toISOString();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["cafe-sales-by-month-ledger", startISO, endISO],
    queryFn: async () => {
      const [money, tickets] = await Promise.all([
        fetchCafeMoney(dateRange.start, dateRange.end),
        fetchCafeTickets(dateRange.start, dateRange.end),
      ]);
      const byMonth = new Map<string, { key: string; label: string; orders: number; gross: number; tax: number; fee: number; net: number }>();
      const month = (key: string) => {
        if (!byMonth.has(key)) byMonth.set(key, { key, label: format(parseISO(`${key}-01`), "MMM yyyy"), orders: 0, gross: 0, tax: 0, fee: 0, net: 0 });
        return byMonth.get(key)!;
      };
      for (const r of money.rows) {
        const m = month(r.business_date.slice(0, 7));
        m.gross += r.gross_cents / 100;
        m.tax += r.tax_cents / 100;
        m.fee += (r.fee_cents + r.tip_cents) / 100;
        m.net += r.net_cents / 100;
      }
      for (const t of tickets.sales) month(clubDateStr(t.created_at).slice(0, 7)).orders += 1;
      const rows = Array.from(byMonth.values()).sort((a, b) => a.key.localeCompare(b.key));
      const sum = (k: "gross" | "tax" | "net" | "orders") => rows.reduce((s, r) => s + r[k], 0);
      return { rows, totalGross: sum("gross"), totalTax: sum("tax"), totalNet: sum("net"), totalOrders: sum("orders"), estimated: money.totals.estimated };
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (error) return <LoadError what="café sales by month" onRetry={() => refetch()} />;

  const rows = data?.rows ?? [];

  return (
    <div className="space-y-6">
      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription>
          Money comes from the revenue ledger, the same source as Revenue by Category: café items only,
          after refunds, with the sales tax actually charged. Shop goods are not included. Orders are
          completed café tickets.
          {!!data?.estimated && ` ${data.estimated} older sale(s) have an estimated split.`}
        </AlertDescription>

      </Alert>

      {/* Summary tiles */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <DollarSign className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Café sales (before tax and card fees)</p>
                <p className="text-2xl font-bold">${data?.totalNet.toFixed(2) ?? "0.00"}</p>
                <p className="text-xs text-muted-foreground">{data?.totalOrders ?? 0} orders</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-secondary">
                <Receipt className="h-5 w-5 text-secondary-foreground" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Sales tax collected</p>
                <p className="text-2xl font-bold">${data?.totalTax.toFixed(2) ?? "0.00"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-accent">
                <Coffee className="h-5 w-5 text-accent-foreground" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Paid by customers (with tax and card fees)</p>
                <p className="text-2xl font-bold">${data?.totalGross.toFixed(2) ?? "0.00"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Monthly bar chart */}
      <Card>
        <CardHeader><CardTitle className="text-lg">Café sales by month</CardTitle></CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">No café sales in this date range.</div>
          ) : (
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={rows}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="label" />
                <YAxis tickFormatter={(v) => `$${v}`} />
                <Tooltip formatter={(v: number) => [`$${v.toFixed(2)}`, "Café sales"]} />
                <Bar dataKey="net" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Monthly breakdown table */}
      {rows.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-lg">Monthly Breakdown</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Month</TableHead>
                  <TableHead className="text-right">Orders</TableHead>
                  <TableHead className="text-right">Café sales</TableHead>
                  <TableHead className="text-right">Sales tax</TableHead>
                  <TableHead className="text-right">Card fees</TableHead>
                  <TableHead className="text-right">Paid by customers</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.key}>
                    <TableCell className="font-medium">{r.label}</TableCell>
                    <TableCell className="text-right">{r.orders}</TableCell>
                    <TableCell className="text-right">${r.net.toFixed(2)}</TableCell>
                    <TableCell className="text-right">${r.tax.toFixed(2)}</TableCell>
                    <TableCell className="text-right">${r.fee.toFixed(2)}</TableCell>
                    <TableCell className="text-right">${r.gross.toFixed(2)}</TableCell>
                  </TableRow>
                ))}
                <TableRow className="font-bold border-t-2">
                  <TableCell>Total</TableCell>
                  <TableCell className="text-right">{data?.totalOrders}</TableCell>
                  <TableCell className="text-right">${data?.totalNet.toFixed(2)}</TableCell>
                  <TableCell className="text-right">${data?.totalTax.toFixed(2)}</TableCell>
                  <TableCell className="text-right">${((data?.totalGross ?? 0) - (data?.totalNet ?? 0) - (data?.totalTax ?? 0)).toFixed(2)}</TableCell>
                  <TableCell className="text-right">${data?.totalGross.toFixed(2)}</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
