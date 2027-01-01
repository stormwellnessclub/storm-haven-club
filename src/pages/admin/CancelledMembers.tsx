import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { toast } from "sonner";
import { format, parseISO } from "date-fns";
import { Search, UserMinus, Undo2, Info, Download } from "lucide-react";
import { CancellationRecordDialog } from "@/components/admin/CancellationRecordDialog";
import { bucketOf, OUTCOMES, owedCents, REFUND_METHODS, type Bucket, type CancellationRecord } from "@/lib/cancellationRecords";
import { downloadCsv } from "@/lib/ptExport";

interface CancelledRow {
  id: string;
  member_id: string | null;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  membership_type: string | null;
  status: string | null;
  records_cancelled_at: string | null;
  records_cancelled_reason: string | null;
  records_collection_status: string | null;
  membership_start_date: string;
  gender: string | null;
  paidYearUpfront: boolean;
  settled: boolean;
  unpaid_bills_cents: number;
  unpaidDuesPeriods: string[];
  record: CancellationRecord | null;
}

const nameOf = (r: CancelledRow) => `${r.first_name ?? ""} ${r.last_name ?? ""}`.trim() || r.email || "—";
const day = (iso: string) => format(parseISO(iso), "MMM d, yyyy");
const leftLabel = (r: CancelledRow) =>
  r.record?.left_on ? day(r.record.left_on) : r.records_cancelled_at ? format(new Date(r.records_cancelled_at), "MMM d, yyyy") : "";

const money = (cents: number) =>
  (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });

const TABS: [Bucket, string][] = [["unmarked", "Not marked yet"], ["owing", "Owes us"], ["closed", "Nothing owed"]];

export default function CancelledMembers() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [addSearch, setAddSearch] = useState("");
  const [selected, setSelected] = useState<{ id: string; label: string } | null>(null);
  const [reason, setReason] = useState("");
  const [marking, setMarking] = useState<CancelledRow | null>(null);

  const { data: rows = [], isLoading, error: loadError } = useQuery({
    queryKey: ["admin-cancelled-members"],
    queryFn: async (): Promise<CancelledRow[]> => {
      const { data, error } = await supabase
        .from("members")
        .select(
          "id, member_id, first_name, last_name, email, phone, membership_type, status, records_cancelled_at, records_cancelled_reason, records_collection_status, membership_start_date, gender, billing_type, is_founding_member"
        )
        .or("records_cancelled_at.not.is.null,status.eq.cancelled")
        .order("records_cancelled_at", { ascending: false, nullsFirst: false })
        .order("updated_at", { ascending: false });
      if (error) throw error;

      const ids = (data || []).map((m) => m.id);
      const bills = new Map<string, { cents: number; duesPeriods: string[] }>();
      const records = new Map<string, CancellationRecord>();
      if (ids.length) {
        const [arrears, marks] = await Promise.all([
          supabase
            .from("billing_arrears")
            .select("member_id, billing_type, period_start, amount_due_cents, amount_paid_cents")
            .in("member_id", ids)
            .in("status", ["unpaid", "partial"]),
          supabase
            .from("member_cancellation_records")
            .select("member_id, outcome, left_on, contract_balance_cents, refund_cents, refund_method, refunded_on, note"),
        ]);
        // Never show $0 owed or "not marked" because a lookup failed.
        if (arrears.error) throw arrears.error;
        if (marks.error) throw marks.error;
        for (const a of arrears.data) {
          const due = (a.amount_due_cents || 0) - (a.amount_paid_cents || 0);
          if (due <= 0) continue;
          const b = bills.get(a.member_id) ?? { cents: 0, duesPeriods: [] };
          b.cents += due;
          if (a.billing_type === "membership_dues") b.duesPeriods.push(a.period_start);
          bills.set(a.member_id, b);
        }
        for (const m of marks.data) records.set(m.member_id, m as CancellationRecord);
      }

      return (data || []).map(({ billing_type, is_founding_member, ...m }) => ({
        ...m,
        paidYearUpfront: billing_type === "annual" || !!is_founding_member,
        settled: m.records_collection_status === "settled",
        unpaid_bills_cents: bills.get(m.id)?.cents ?? 0,
        unpaidDuesPeriods: bills.get(m.id)?.duesPeriods ?? [],
        record: records.get(m.id) ?? null,
      }));
    },
  });

  // Members eligible to move onto the list (not already on it)
  const { data: candidates = [] } = useQuery({
    queryKey: ["admin-cancelled-candidates", addSearch],
    enabled: addOpen && addSearch.trim().length >= 2,
    queryFn: async () => {
      const q = addSearch.trim();
      const { data, error } = await supabase
        .from("members")
        .select("id, member_id, first_name, last_name, email, status")
        .is("records_cancelled_at", null)
        .neq("status", "cancelled")
        .or(
          `first_name.ilike.%${q}%,last_name.ilike.%${q}%,email.ilike.%${q}%,member_id.ilike.%${q}%`
        )
        .limit(20);
      if (error) throw error;
      return data || [];
    },
  });

  const addMutation = useMutation({
    mutationFn: async ({ memberId, note }: { memberId: string; note: string }) => {
      const { data: auth } = await supabase.auth.getUser();
      const { error } = await supabase
        .from("members")
        .update({
          records_cancelled_at: new Date().toISOString(),
          records_cancelled_by: auth.user?.id ?? null,
          records_cancelled_reason: note || null,
        })
        .eq("id", memberId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Moved to cancelled list — no email was sent");
      setAddOpen(false);
      setSelected(null);
      setReason("");
      setAddSearch("");
      queryClient.invalidateQueries({ queryKey: ["admin-cancelled-members"] });
      queryClient.invalidateQueries({ queryKey: ["admin-members"] });
    },
    onError: (e: any) => toast.error(e.message || "Could not update member"),
  });

  const restoreMutation = useMutation({
    mutationFn: async (memberId: string) => {
      const { error } = await supabase
        .from("members")
        .update({
          records_cancelled_at: null,
          records_cancelled_by: null,
          records_cancelled_reason: null,
          records_collection_status: null,
        })
        .eq("id", memberId);
      if (error) throw error;
      // They are a member again, so the old mark must not follow them.
      const { error: markError } = await supabase.from("member_cancellation_records").delete().eq("member_id", memberId);
      if (markError) throw markError;
    },
    onSuccess: () => {
      toast.success("Removed from cancelled list");
      queryClient.invalidateQueries({ queryKey: ["admin-cancelled-members"] });
      queryClient.invalidateQueries({ queryKey: ["admin-members"] });
    },
    onError: (e: any) => toast.error(e.message || "Could not update member"),
  });

  const settledMutation = useMutation({
    mutationFn: async ({ memberId, value }: { memberId: string; value: string | null }) => {
      const { error } = await supabase
        .from("members")
        .update({ records_collection_status: value })
        .eq("id", memberId);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-cancelled-members"] }),
    onError: (e: any) => toast.error(e.message || "Could not update member"),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [r.first_name, r.last_name, r.email, r.member_id]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [rows, search]);

  const inBucket = (list: CancelledRow[], b: Bucket) => list.filter((r) => bucketOf(r) === b);
  // Totals always cover everyone; the search box only narrows the lists below.
  const owingAll = inBucket(rows, "owing");
  const unmarkedAll = inBucket(rows, "unmarked");
  const totalOwed = owingAll.reduce((s, r) => s + owedCents(r), 0);
  const unmarkedBills = unmarkedAll.reduce((s, r) => s + owedCents(r), 0);
  const brokeCount = rows.filter((r) => r.record?.outcome === "broke_contract").length;
  const refunded = rows.reduce((s, r) => s + (r.record?.refund_cents ?? 0), 0);

  const exportCsv = () =>
    downloadCsv(`cancelled-members-${format(new Date(), "yyyy-MM-dd")}`, rows.map((r) => ({
      Name: nameOf(r),
      Email: r.email,
      Phone: r.phone,
      Membership: r.membership_type,
      Started: r.membership_start_date,
      Left: leftLabel(r),
      "What happened": r.record ? OUTCOMES[r.record.outcome].label : "Not marked yet",
      "Unpaid bills": (r.unpaid_bills_cents / 100).toFixed(2),
      "Contract months owed": ((r.record?.contract_balance_cents ?? 0) / 100).toFixed(2),
      "Total owed": (owedCents(r) / 100).toFixed(2),
      Settled: r.settled ? "Yes" : "No",
      Refunded: ((r.record?.refund_cents ?? 0) / 100).toFixed(2),
      "Refund method": r.record?.refund_method ? REFUND_METHODS[r.record.refund_method] : "",
      "Refund date": r.record?.refunded_on ?? "",
      Note: [r.records_cancelled_reason, r.record?.note].filter(Boolean).join(" | "),
    })));

  const renderTable = (list: CancelledRow[]) => (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Member</TableHead>
          <TableHead>Left</TableHead>
          <TableHead>What happened</TableHead>
          <TableHead className="text-right">Owed</TableHead>
          <TableHead>Note</TableHead>
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {list.length === 0 && (
          <TableRow>
            <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
              No members in this list.
            </TableCell>
          </TableRow>
        )}
        {list.map((r) => {
          const owed = owedCents(r);
          const notes = [r.records_cancelled_reason, r.record?.note].filter(Boolean).join(" · ");
          return (
            <TableRow key={r.id}>
              <TableCell>
                <Link to={`/admin/members/${r.id}`} className="font-medium hover:underline">{nameOf(r)}</Link>
                <div className="text-xs text-muted-foreground">{r.email}</div>
                <div className="text-xs text-muted-foreground">{r.membership_type}</div>
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">{leftLabel(r) || "—"}</TableCell>
              <TableCell className="text-sm">
                {r.record ? OUTCOMES[r.record.outcome].label : <span className="text-muted-foreground">Not marked yet</span>}
                {!!r.record?.refund_cents && (
                  <div className="text-xs text-muted-foreground">
                    Refunded {money(r.record.refund_cents)}
                    {r.record.refund_method && ` by ${REFUND_METHODS[r.record.refund_method]}`}
                    {r.record.refunded_on && `, ${day(r.record.refunded_on)}`}
                  </div>
                )}
              </TableCell>
              <TableCell className="text-right">
                <span className={owed > 0 ? "font-semibold text-destructive" : "text-muted-foreground"}>{money(owed)}</span>
                {owed > 0 && !!r.record?.contract_balance_cents && (
                  <div className="text-xs text-muted-foreground">
                    {money(r.unpaid_bills_cents)} bills + {money(r.record.contract_balance_cents)} contract
                  </div>
                )}
                {r.settled && <div className="text-xs text-muted-foreground">Settled</div>}
              </TableCell>
              <TableCell className="text-sm text-muted-foreground max-w-[240px] truncate" title={notes}>{notes || "—"}</TableCell>
              <TableCell className="text-right space-x-2 whitespace-nowrap">
                <Button size="sm" variant={r.record ? "outline" : "default"} onClick={() => setMarking(r)}>
                  {r.record ? "Edit" : "Mark"}
                </Button>
                {r.settled ? (
                  <Button size="sm" variant="ghost" onClick={() => settledMutation.mutate({ memberId: r.id, value: null })}>
                    Unmark settled
                  </Button>
                ) : owed > 0 && (
                  <Button size="sm" variant="outline" onClick={() => settledMutation.mutate({ memberId: r.id, value: "settled" })}>
                    Mark settled
                  </Button>
                )}
                {r.records_cancelled_at && r.status !== "cancelled" && (
                  <Button size="sm" variant="ghost" onClick={() => restoreMutation.mutate(r.id)}>
                    <Undo2 className="h-3.5 w-3.5 mr-1" />
                    Restore
                  </Button>
                )}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">Cancelled Members</h1>
            <p className="text-sm text-muted-foreground">
              Internal records list — moving someone here never sends an email.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={exportCsv} disabled={!rows.length}>
              <Download className="h-4 w-4 mr-2" />
              Download report
            </Button>
            <Button onClick={() => setAddOpen(true)}>
              <UserMinus className="h-4 w-4 mr-2" />
              Add to cancelled list
            </Button>
          </div>
        </div>

        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            Members on this list are excluded from your active member count and are blocked from
            check-in and booking. Their Stripe billing is left untouched so outstanding balances can
            still be collected.
          </AlertDescription>
        </Alert>

        {loadError && (
          <Alert variant="destructive">
            <AlertDescription>Could not load the cancelled list, so nothing below is accurate: {(loadError as Error).message}</AlertDescription>
          </Alert>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Owed to the club", value: money(totalOwed), note: `${owingAll.length} marked members` },
            { label: "Broke contract", value: brokeCount, note: `of ${rows.length} cancelled` },
            { label: "Not marked yet", value: unmarkedAll.length, note: `${money(unmarkedBills)} in unpaid bills, not in the total` },
            { label: "Refunds recorded", value: money(refunded), note: "Entered by staff, including Zelle" },
          ].map((c) => (
            <Card key={c.label}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm text-muted-foreground">{c.label}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-semibold">{loadError || isLoading ? "—" : c.value}</div>
                <p className="text-xs text-muted-foreground">{loadError || isLoading ? "" : c.note}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search cancelled members..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <Tabs defaultValue="unmarked">
          <TabsList>
            {TABS.map(([key, label]) => (
              <TabsTrigger key={key} value={key}>
                {label} <Badge variant="secondary" className="ml-2">{inBucket(filtered, key).length}</Badge>
              </TabsTrigger>
            ))}
          </TabsList>
          {TABS.map(([key]) => (
            <TabsContent key={key} value={key}>
              <Card>
                <CardContent className="p-0">
                  {isLoading ? (
                    <div className="p-8 text-center text-muted-foreground">Loading…</div>
                  ) : (
                    renderTable(inBucket(filtered, key))
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          ))}
        </Tabs>
      </div>

      {marking && (
        <CancellationRecordDialog
          key={marking.id}
          member={{ ...marking, name: nameOf(marking) }}
          onClose={() => setMarking(null)}
          onSaved={() => queryClient.invalidateQueries({ queryKey: ["admin-cancelled-members"] })}
        />
      )}

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add member to cancelled list</DialogTitle>
            <DialogDescription>
              Records only — no email is sent and Stripe billing is not changed.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              placeholder="Search members by name, email or ID..."
              value={addSearch}
              onChange={(e) => {
                setAddSearch(e.target.value);
                setSelected(null);
              }}
            />
            {!selected && addSearch.trim().length >= 2 && (
              <div className="max-h-56 overflow-y-auto rounded-md border divide-y">
                {candidates.length === 0 && (
                  <div className="p-3 text-sm text-muted-foreground">No matches</div>
                )}
                {candidates.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className="w-full text-left p-3 hover:bg-muted"
                    onClick={() =>
                      setSelected({
                        id: c.id,
                        label: `${c.first_name ?? ""} ${c.last_name ?? ""}`.trim() || c.email || "",
                      })
                    }
                  >
                    <div className="text-sm font-medium">
                      {`${c.first_name ?? ""} ${c.last_name ?? ""}`.trim() || "—"}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {c.email} · {c.status}
                    </div>
                  </button>
                ))}
              </div>
            )}
            {selected && (
              <div className="rounded-md border p-3 text-sm">
                Selected: <span className="font-medium">{selected.label}</span>
              </div>
            )}
            <Textarea
              placeholder="Internal note (optional) — e.g. stopped paying, moved away"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!selected || addMutation.isPending}
              onClick={() => selected && addMutation.mutate({ memberId: selected.id, note: reason })}
            >
              Add to list
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
