import { useState } from "react";
import { format, addDays, parseISO } from "date-fns";
import { User, CreditCard, AlertTriangle, Clock, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { LoadError } from "@/components/admin/LoadError";
import { useUpcomingPayments } from "@/hooks/usePaymentTracking";
import { TIER_OPTIONS as tiers, type CardStatus } from "@/lib/paymentTracking";
import { clubTodayDateStr } from "@/lib/clubTime";
import { money } from "@/lib/revenueLedger";
import { useNavigate } from "react-router-dom";

export function UpcomingPaymentsTab() {
  const navigate = useNavigate();
  const [daysAhead, setDaysAhead] = useState(30);
  const [filters, setFilters] = useState<{
    tier?: string;
    cardStatus?: "expiring" | "expired" | "valid";
    foundingMemberOnly?: boolean;
  }>({});

  const { data, isLoading, isError, refetch } = useUpcomingPayments(daysAhead, filters);
  const payments = data?.payments ?? [];

  const today = clubTodayDateStr();
  const weekEnd = format(addDays(new Date(`${today}T12:00:00`), 7), "yyyy-MM-dd");
  const total = (list: typeof payments) => list.reduce((sum, p) => sum + p.expected_amount, 0);
  const cardProblem = payments.filter((p) => p.card_status !== "valid");

  const getCardBadge = (status: CardStatus) => {
    switch (status) {
      case "expired":
        return <Badge variant="destructive">Expired</Badge>;
      case "missing":
        return <Badge variant="destructive">No card</Badge>;
      case "expiring":
        return <Badge className="bg-amber-500/20 text-amber-700 dark:text-amber-400">Expires before billing</Badge>;
      default:
        return <Badge variant="secondary">Valid</Badge>;
    }
  };

  const cards = [
    { label: "Next 7 days", value: money(total(payments.filter((p) => p.next_billing_date <= weekEnd))), tone: "" },
    { label: `Next ${daysAhead} days`, value: money(total(payments)), tone: "" },
    { label: "With a card problem", value: money(total(cardProblem)), tone: "text-amber-600" },
    { label: "Bills with a card problem", value: String(cardProblem.length), tone: "text-destructive" },
  ];

  return (
    <div className="space-y-4">
      {/* Summary Cards */}
      {isError ? (
        <LoadError what="upcoming payments" onRetry={() => refetch()} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((c) => (
              <Card key={c.label}>
                <CardContent className="pt-6">
                  <p className="text-sm text-muted-foreground">{c.label}</p>
                  <p className={`text-2xl font-bold ${c.tone}`}>{isLoading ? "…" : c.value}</p>
                </CardContent>
              </Card>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">
            Estimated dues at list price on each member's saved billing date. Discounts, card fees and the yearly
            initiation fee are not included.
            {!!data?.missingDate && ` ${data.missingDate} member(s) have no future billing date saved and are not counted.`}
          </p>
        </>
      )}

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap gap-4 items-center">
            <Select
              value={daysAhead.toString()}
              onValueChange={(value) => setDaysAhead(parseInt(value))}
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Time Range" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7">Next 7 days</SelectItem>
                <SelectItem value="14">Next 14 days</SelectItem>
                <SelectItem value="30">Next 30 days</SelectItem>
                <SelectItem value="60">Next 60 days</SelectItem>
                <SelectItem value="90">Next 90 days</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={filters.tier || "all"}
              onValueChange={(value) =>
                setFilters((f) => ({ ...f, tier: value === "all" ? undefined : value }))
              }
            >
              <SelectTrigger className="w-[120px]">
                <SelectValue placeholder="Tier" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Tiers</SelectItem>
                {tiers.map((tier) => (
                  <SelectItem key={tier.value} value={tier.value}>
                    {tier.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={filters.cardStatus || "all"}
              onValueChange={(value) =>
                setFilters((f) => ({
                  ...f,
                  cardStatus: value === "all" ? undefined : (value as any),
                }))
              }
            >
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="Card Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Cards</SelectItem>
                <SelectItem value="expired">Expired or no card</SelectItem>
                <SelectItem value="expiring">Expires before billing</SelectItem>
                <SelectItem value="valid">Valid</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex items-center gap-2">
              <Switch
                id="founding-filter"
                checked={filters.foundingMemberOnly || false}
                onCheckedChange={(checked) =>
                  setFilters((f) => ({ ...f, foundingMemberOnly: checked }))
                }
              />
              <Label htmlFor="founding-filter" className="text-sm">Founding Only</Label>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-primary" />
            Upcoming Payments
            {data && (
              <Badge variant="secondary" className="ml-2">
                {payments.length}
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : isError ? (
            <p className="text-center py-12 text-muted-foreground">Not loaded</p>
          ) : payments.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              No upcoming payments in this period
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Member</TableHead>
                  <TableHead>Tier</TableHead>
                  <TableHead>Expected Amount</TableHead>
                  <TableHead>Next Billing</TableHead>
                  <TableHead>Card on File</TableHead>
                  <TableHead>Card Expiry</TableHead>
                  <TableHead>Card Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map((payment) => (
                  <TableRow key={`${payment.member_id}-${payment.next_billing_date}`}>
                    <TableCell>
                      <div>
                        <p className="font-medium">{payment.member_name}</p>
                        <p className="text-xs text-muted-foreground">{payment.member_email}</p>
                        {payment.is_founding_member && (
                          <Badge variant="outline" className="text-xs mt-1">Founding</Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{payment.membership_type}</Badge>
                    </TableCell>
                    <TableCell className="font-medium">
                      {money(payment.expected_amount)}
                      {payment.pays_yearly && <p className="text-xs font-normal text-muted-foreground">Yearly</p>}
                    </TableCell>
                    <TableCell>
                      {format(parseISO(payment.next_billing_date), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell>
                      {payment.card_last4 ? (
                        <span className="flex items-center gap-1">
                          <CreditCard className="h-4 w-4 text-muted-foreground" />
                          {payment.card_brand} •••• {payment.card_last4}
                        </span>
                      ) : (
                        <span className="text-destructive flex items-center gap-1">
                          <AlertTriangle className="h-4 w-4" />
                          No Card
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      {payment.card_exp_month && payment.card_exp_year ? (
                        <span>{payment.card_exp_month}/{payment.card_exp_year}</span>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell>{getCardBadge(payment.card_status)}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => navigate(`/admin/members/${payment.member_id}`)}
                      >
                        <User className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
