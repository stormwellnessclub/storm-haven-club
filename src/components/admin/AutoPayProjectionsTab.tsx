import { useMemo } from "react";
import { addMonths, endOfMonth, format, parseISO, startOfMonth } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, TrendingUp, AlertTriangle, PieChart } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { LoadError } from "@/components/admin/LoadError";
import { extractTier } from "@/lib/membershipPricing";
import { fetchAllRows } from "@/lib/fetchAllRows";
import { clubTodayDateStr } from "@/lib/clubTime";
import { cardStatusOn, duesDates, listPriceDues, paysYearly, type BillingMember } from "@/lib/paymentTracking";

interface ProjectionMember extends BillingMember {
  id: string;
  card_last4: string | null;
  card_exp_month: number | null;
  card_exp_year: number | null;
}

function useProjectionMembers() {
  return useQuery({
    queryKey: ["projection-members"],
    queryFn: () =>
      fetchAllRows<ProjectionMember>((from, to) =>
        supabase
          .from("members")
          .select("id, membership_type, gender, is_founding_member, billing_type, next_billing_date, card_last4, card_exp_month, card_exp_year")
          .not("stripe_subscription_id", "is", null)
          .is("records_cancelled_at", null)
          .in("status", ["active", "past_due"])
          .order("id")
          .range(from, to)),
  });
}

export function AutoPayProjectionsTab() {
  const { data: members, isLoading, isError, refetch } = useProjectionMembers();

  const projections = useMemo(() => {
    if (!members) return null;

    const today = clubTodayDateStr();
    const firstMonth = startOfMonth(new Date(`${today}T12:00:00`));
    const months = Array.from({ length: 6 }, (_, i) => format(addMonths(firstMonth, i), "yyyy-MM"));
    const until = format(endOfMonth(addMonths(firstMonth, 5)), "yyyy-MM-dd");
    const byMonth = new Map(months.map((m) => [m, { expected: 0, atRisk: 0 }]));
    const tierBreakdown: Record<string, { count: number; monthlyRevenue: number }> = {};
    const riskSummary = { low: 0, medium: 0, high: 0, lowAmount: 0, mediumAmount: 0, highAmount: 0 };
    const yearlyRenewals: { id: string; renewalDate: string; amount: number; tier: string }[] = [];
    const soon = format(addMonths(new Date(`${today}T12:00:00`), 3), "yyyy-MM-dd");
    let missingDate = 0;

    for (const member of members) {
      const tier = extractTier(member.membership_type);
      const price = listPriceDues(member);
      const card = cardStatusOn(member, today, soon);
      const risk = card === "valid" ? "low" : card === "expiring" ? "medium" : "high";
      riskSummary[risk]++;

      if (!paysYearly(member)) {
        if (!tierBreakdown[tier]) tierBreakdown[tier] = { count: 0, monthlyRevenue: 0 };
        tierBreakdown[tier].count++;
        tierBreakdown[tier].monthlyRevenue += price;
        riskSummary[`${risk}Amount`] += price;
      }

      if (!member.next_billing_date || member.next_billing_date < today) {
        missingDate++;
        continue;
      }
      if (paysYearly(member)) {
        yearlyRenewals.push({ id: member.id, renewalDate: member.next_billing_date, amount: price, tier });
      }
      for (const day of duesDates(member, today, until)) {
        const month = byMonth.get(day.slice(0, 7));
        if (!month) continue;
        month.expected += price;
        if (cardStatusOn(member, today, day) !== "valid") month.atRisk += price;
      }
    }

    return {
      monthlyData: months.map((m, i) => ({
        month: `${format(parseISO(`${m}-01`), "MMM yyyy")}${i === 0 ? " (rest of)" : ""}`,
        ...byMonth.get(m)!,
      })),
      tierBreakdown,
      riskSummary,
      missingDate,
      yearlyRenewals: yearlyRenewals.sort((a, b) => a.renewalDate.localeCompare(b.renewalDate)),
    };
  }, [members]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isError) return <LoadError what="the projection" onRetry={() => refetch()} />;
  if (!projections) return null;

  const tierColors: Record<string, string> = {
    silver: "#94a3b8",
    gold: "#eab308",
    platinum: "#a78bfa",
    diamond: "#22d3ee",
  };

  const totalMonthlyExpected = Object.values(projections.tierBreakdown).reduce((s, t) => s + t.monthlyRevenue, 0);

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        An estimate, not revenue. It uses list prices before discounts and card fees, each member's saved billing date,
        and assumes nobody joins, leaves or changes plan.
        {projections.missingDate > 0 && ` ${projections.missingDate} member(s) have no future billing date and are not in the chart.`}
      </p>
      {/* Top summary */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Monthly dues at list price</p>
            <p className="text-2xl font-bold text-green-600">${totalMonthlyExpected.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Secure (Valid Cards)</p>
            <p className="text-2xl font-bold" style={{ color: 'hsl(var(--primary))' }}>${projections.riskSummary.lowAmount.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Card expires within 3 months</p>
            <p className="text-2xl font-bold text-amber-600">${projections.riskSummary.mediumAmount.toLocaleString()}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">No card or expired</p>
            <p className="text-2xl font-bold text-destructive">${projections.riskSummary.highAmount.toLocaleString()}</p>
          </CardContent>
        </Card>
      </div>

      {/* Monthly Projection Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-primary" />
            Estimated dues, next 6 months
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={projections.monthlyData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="month" className="text-xs" />
                <YAxis tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} className="text-xs" />
                <Tooltip
                  formatter={(value: number, name: string) => [`$${value.toLocaleString()}`, name === "expected" ? "Expected" : "At Risk"]}
                />
                <Bar dataKey="expected" fill="hsl(142, 71%, 45%)" radius={[4, 4, 0, 0]} name="Expected" />
                <Bar dataKey="atRisk" fill="hsl(38, 92%, 50%)" radius={[4, 4, 0, 0]} name="At Risk" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Tier Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PieChart className="h-5 w-5 text-primary" />
              Monthly dues by tier
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {Object.entries(projections.tierBreakdown).map(([tier, data]) => {
                const pct = totalMonthlyExpected > 0 ? Math.round((data.monthlyRevenue / totalMonthlyExpected) * 100) : 0;
                return (
                  <div key={tier} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2 capitalize">
                        <span className="w-3 h-3 rounded-full" style={{ backgroundColor: tierColors[tier] || "#64748b" }} />
                        {tier}
                        <Badge variant="secondary" className="text-xs">{data.count} members</Badge>
                      </span>
                      <span className="font-medium">${data.monthlyRevenue.toLocaleString()}/mo ({pct}%)</span>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: tierColors[tier] || "#64748b" }} />
                    </div>
                  </div>
                );
              })}
              {Object.keys(projections.tierBreakdown).length === 0 && (
                <p className="text-sm text-muted-foreground">No members paying monthly</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Risk Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Card Risk Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-green-500" /> Valid Cards
                </span>
                <span className="font-medium">{projections.riskSummary.low} members</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-amber-500" /> Expiring Soon
                </span>
                <span className="font-medium">{projections.riskSummary.medium} members</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-destructive" /> Expired / No Card
                </span>
                <span className="font-medium">{projections.riskSummary.high} members</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Yearly renewals */}
      {projections.yearlyRenewals.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Next yearly renewals</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {projections.yearlyRenewals.slice(0, 20).map((r) => (
                <div key={r.id} className="flex items-center justify-between text-sm border-b border-border py-2 last:border-0">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="capitalize">{r.tier}</Badge>
                    <span>Renewal: {format(parseISO(r.renewalDate), "MMM d, yyyy")}</span>
                  </div>
                  <span className="font-medium">${r.amount.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
