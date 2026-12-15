import { useState, type ReactNode } from "react";
import { useMutation } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, CreditCard, DollarSign, Loader2, RefreshCw, TrendingUp, Users } from "lucide-react";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { LoadError } from "@/components/admin/LoadError";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useMemberHealth, usePaymentReport } from "@/hooks/usePaymentReport";
import { percent, percentLabel } from "@/lib/paymentTracking";
import { money } from "@/lib/revenueLedger";
import { toast } from "sonner";

function Stat({ label, value, note, icon }: { label: string; value: ReactNode; note: string; icon?: ReactNode }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{label}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        <p className="text-xs text-muted-foreground">{note}</p>
      </CardContent>
    </Card>
  );
}

function Line({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-sm">{label}</p>
        {note && <p className="text-xs text-muted-foreground">{note}</p>}
      </div>
      <span className="text-lg font-semibold">{value}</span>
    </div>
  );
}

export default function PaymentReports() {
  const [days, setDays] = useState(30);
  const report = usePaymentReport(days);
  const health = useMemberHealth();
  const bills = report.data?.bills;

  const sync = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("sync-subscription-status", { body: {} });
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      toast.success(`Sync completed: ${data?.summary?.synced ?? 0} synced, ${data?.summary?.discrepancies ?? 0} discrepancies found`);
      report.refetch();
      health.refetch();
    },
    onError: (error: Error) => toast.error(error.message || "Failed to sync subscription status"),
  });

  return (
    <AdminLayout title="Payment Reports">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold">Payment Reports</h2>
            <p className="text-muted-foreground">Club revenue, how member bills are being paid, and members who need attention</p>
          </div>
          <div className="flex gap-2">
            <Select value={days.toString()} onValueChange={(value) => setDays(parseInt(value))}>
              <SelectTrigger className="w-[180px]"><SelectValue placeholder="Select period" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="7">Last 7 days</SelectItem>
                <SelectItem value="30">Last 30 days</SelectItem>
                <SelectItem value="90">Last 90 days</SelectItem>
                <SelectItem value="365">Last 365 days</SelectItem>
              </SelectContent>
            </Select>
            <Button onClick={() => sync.mutate()} disabled={sync.isPending} variant="outline">
              {sync.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <RefreshCw className="h-4 w-4 mr-2" />}
              Sync Status
            </Button>
          </div>
        </div>

        {health.isError ? (
          <LoadError what="member counts" onRetry={() => health.refetch()} />
        ) : !health.data ? (
          <Skeleton className="h-32 w-full" />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Active members" value={health.data.active} note={`of ${health.data.current} current members`} icon={<CheckCircle2 className="h-4 w-4 text-green-600" />} />
            <Stat label="Past due" value={health.data.pastDue} note="Marked past due today" icon={<AlertTriangle className="h-4 w-4 text-amber-600" />} />
            <Stat label="Share in good standing" value={percentLabel(percent(health.data.active, health.data.active + health.data.pastDue))} note="Active out of active and past due" icon={<TrendingUp className="h-4 w-4 text-blue-600" />} />
            <Stat label="Repeated failures" value={health.data.repeatedFailures} note="Members with 2 or more unpaid tries in 30 days" icon={<Users className="h-4 w-4 text-red-600" />} />
          </div>
        )}

        <Tabs defaultValue="bills" className="space-y-4">
          <TabsList>
            <TabsTrigger value="bills">Revenue and bills</TabsTrigger>
            <TabsTrigger value="members">Members</TabsTrigger>
          </TabsList>

          <TabsContent value="bills" className="space-y-4">
            {report.isError ? (
              <LoadError what="revenue and bills" onRetry={() => report.refetch()} />
            ) : !report.data || !bills ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Stat label="Club revenue" value={money(report.data.revenue)} note="All sales after refunds. Excludes tax, card fees, tips and gift card sales" icon={<DollarSign className="h-4 w-4 text-green-600" />} />
                  <Stat label="Member bills paid" value={money(bills.collected)} note="Bills only, after refunds. Includes card fees" icon={<CreditCard className="h-4 w-4 text-blue-600" />} />
                  <Stat label="Paid on the first try" value={percentLabel(percent(bills.paidFirstTry, bills.bills))} note={`${bills.paidFirstTry} of ${bills.bills} bills`} />
                  <Stat label="Recovered after failing" value={percentLabel(percent(bills.recovered, bills.recovered + bills.unpaid))} note={`${bills.recovered} of ${bills.recovered + bills.unpaid} bills that failed`} />
                </div>

                <Card>
                  <CardHeader>
                    <CardTitle>Member bills in this period</CardTitle>
                    <CardDescription>Each bill is counted once, however many times the card was tried.</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow><TableHead>Result</TableHead><TableHead>Bills</TableHead><TableHead>Share</TableHead></TableRow>
                      </TableHeader>
                      <TableBody>
                        {[
                          ["Paid on the first try", bills.paidFirstTry],
                          ["Failed, then settled", bills.recovered],
                          ["Still unpaid", bills.unpaid],
                        ].map(([label, n]) => (
                          <TableRow key={label}>
                            <TableCell>{label}</TableCell>
                            <TableCell>{n}</TableCell>
                            <TableCell>{percentLabel(percent(Number(n), bills.bills))}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    <p className="mt-3 text-sm text-muted-foreground">
                      {money(bills.unpaidAmount)} still unpaid from {bills.unpaidMembers} member(s).
                      {report.data.pending > 0 && ` ${report.data.pending} payment(s) still processing.`}
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader><CardTitle>Why cards were declined</CardTitle></CardHeader>
                  <CardContent>
                    {bills.declineReasons.length === 0 ? (
                      <p className="text-muted-foreground text-center py-8">No decline reasons recorded in this period</p>
                    ) : (
                      <Table>
                        <TableHeader><TableRow><TableHead>Reason</TableHead><TableHead>Card tries</TableHead></TableRow></TableHeader>
                        <TableBody>
                          {bills.declineReasons.slice(0, 10).map((r) => (
                            <TableRow key={r.reason}>
                              <TableCell className="capitalize">{r.reason.replace(/_/g, " ")}</TableCell>
                              <TableCell><Badge variant="outline">{r.count}</Badge></TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </CardContent>
                </Card>
              </>
            )}
          </TabsContent>

          <TabsContent value="members">
            {health.isError ? (
              <LoadError what="member counts" onRetry={() => health.refetch()} />
            ) : !health.data ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle>Current members</CardTitle>
                    <CardDescription>Today, leaving out anyone on the Cancelled Members list</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <Line label="Active" value={health.data.active} />
                    <Line label="Past due" value={health.data.pastDue} />
                    <Line label="Frozen" value={health.data.frozen} />
                    <div className="border-t pt-4"><Line label="Total current members" value={health.data.current} /></div>
                    <Line label="Cancelled, all time" value={health.data.cancelledEver} note="Not part of the total above" />
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>Needs attention</CardTitle>
                    <CardDescription>The same member can appear on more than one line</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <Line label="Unpaid bill from the last 7 days" value={health.data.unpaidThisWeek} />
                    <Line label="Two or more unpaid tries in 30 days" value={health.data.repeatedFailures} />
                    <Line label="Card already expired" value={health.data.cardExpired} />
                    <Line label="Card expires within about 30 days" value={health.data.cardExpiringSoon} />
                  </CardContent>
                </Card>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </AdminLayout>
  );
}
