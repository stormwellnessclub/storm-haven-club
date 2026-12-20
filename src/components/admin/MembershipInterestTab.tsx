import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatInTimeZone } from "date-fns-tz";
import { Copy, Download, Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { neutralizeCsvFormula } from "@/lib/csvSafe";
import { inviteLink } from "@/lib/membershipInterest";

type Interest = {
  id: string; created_at: string; first_name: string; last_name: string; email: string; phone: string | null;
  membership_tier: string | null; referred_by_member: string | null; note: string | null; referral_code: string | null;
  status: "new" | "invited" | "applied"; invite_token: string | null; invited_at: string | null; applied_at: string | null;
};

const when = (iso: string) => formatInTimeZone(new Date(iso), "America/Detroit", "MMM d, yyyy h:mm a");
const STATUS_LABEL = { new: "Interested", invited: "Access granted", applied: "Applied" } as const;
const PAGE = 500;

/** Everyone, newest first; pages through the list so nothing past the first batch is missed. */
async function loadAll(): Promise<Interest[]> {
  const rows: Interest[] = [];
  for (;;) {
    const { data, error } = await (supabase.from("membership_interest") as any)
      .select("*").order("created_at", { ascending: false }).order("id").range(rows.length, rows.length + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}

export function useMembershipInterestCount() {
  const { data } = useQuery({
    queryKey: ["membership-interest-count"],
    queryFn: async () => {
      const { count, error } = await (supabase.from("membership_interest") as any)
        .select("id", { count: "exact", head: true }).eq("status", "new");
      if (error) throw error;
      return count ?? 0;
    },
  });
  return data ?? 0;
}

export function MembershipInterestTab() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");

  const { data: rows = [], isLoading, isError } = useQuery({ queryKey: ["membership-interest"], queryFn: loadAll });
  const { data: settings } = useQuery({
    queryKey: ["membership-application-settings"],
    queryFn: async () => {
      const { data, error } = await (supabase.from("membership_application_settings") as any).select("applications_open").maybeSingle();
      if (error) throw error;
      return data as { applications_open: boolean } | null;
    },
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["membership-interest"] });
    queryClient.invalidateQueries({ queryKey: ["membership-interest-count"] });
  };

  const setOpen = useMutation({
    mutationFn: async (open: boolean) => {
      const { data, error } = await (supabase.from("membership_application_settings") as any)
        .update({ applications_open: open, updated_at: new Date().toISOString(), updated_by: user?.id ?? null })
        .eq("id", true).select("applications_open");
      if (error) throw error;
      if (!data?.length) throw new Error("Only an admin can open or close applications.");
    },
    onSuccess: (_d, open) => {
      queryClient.invalidateQueries({ queryKey: ["membership-application-settings"] });
      queryClient.invalidateQueries({ queryKey: ["membership-application-access"] });
      toast.success(open ? "Membership applications are open." : "Membership applications are closed.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const setAccess = useMutation({
    mutationFn: async ({ row, grant }: { row: Interest; grant: boolean }) => {
      const token = grant ? crypto.randomUUID() : null;
      const { data, error } = await (supabase.from("membership_interest") as any)
        .update(grant
          ? { status: "invited", invite_token: token, invited_at: new Date().toISOString(), invited_by: user?.id ?? null }
          : { status: "new", invite_token: null, invited_at: null, invited_by: null })
        .eq("id", row.id).neq("status", "applied").select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("This entry could not be changed.");
      return token;
    },
    onSuccess: async (token) => {
      refresh();
      if (token) {
        try { await navigator.clipboard.writeText(inviteLink(token)); toast.success("Access granted. Private application link copied."); }
        catch { toast.success("Access granted. Use Copy link to share it."); }
      } else toast.success("Access removed.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => `${r.first_name} ${r.last_name} ${r.email} ${r.phone ?? ""} ${r.referred_by_member ?? ""}`.toLowerCase().includes(q));
  }, [rows, search]);

  const exportCsv = () => {
    const lines = [["Received", "First name", "Last name", "Email", "Phone", "Tier", "Referred by", "Note", "Referral link code", "Status"],
      ...shown.map((r) => [when(r.created_at), r.first_name, r.last_name, r.email, r.phone ?? "", r.membership_tier ?? "", r.referred_by_member ?? "", r.note ?? "", r.referral_code ?? "", STATUS_LABEL[r.status]])];
    const csv = lines.map((l) => l.map((c) => `"${neutralizeCsvFormula(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const a = document.createElement("a");
    a.href = url; a.download = "membership-interest.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  const open = settings?.applications_open ?? false;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3">
        <div>
          <p className="font-medium">Membership applications are {open ? "open" : "closed"}</p>
          <p className="text-sm text-muted-foreground">
            {open
              ? "Anyone can apply on the website."
              : "Membership is by invitation only. The website shows the membership invitation form. Only people you grant access to can apply."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm">Open applications</span>
          <Switch aria-label="Open applications" checked={open} disabled={!settings || setOpen.isPending} onCheckedChange={(v) => setOpen.mutate(v)} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input aria-label="Search invitation forms" placeholder="Search name, email, phone or referral" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-8" />
        </div>
        <Button variant="outline" size="sm" onClick={exportCsv} disabled={!shown.length}>
          <Download className="h-4 w-4 mr-1" /> Export
        </Button>
        <span className="text-sm text-muted-foreground">{shown.length} of {rows.length}</span>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : isError ? (
        <p className="text-sm text-destructive">The invitation forms could not be loaded.</p>
      ) : !shown.length ? (
        <p className="text-sm text-muted-foreground py-6 text-center">No membership invitation forms yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Received</TableHead><TableHead>Name</TableHead><TableHead>Contact</TableHead>
                <TableHead>Tier</TableHead><TableHead>Referred by</TableHead><TableHead>Note</TableHead>
                <TableHead>Status</TableHead><TableHead className="text-right">Access</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="whitespace-nowrap text-sm">{when(r.created_at)}</TableCell>
                  <TableCell className="font-medium">{r.first_name} {r.last_name}</TableCell>
                  <TableCell className="text-sm"><div>{r.email}</div><div className="text-muted-foreground">{r.phone ?? "Not recorded"}</div></TableCell>
                  <TableCell className="text-sm">{r.membership_tier ?? "Not given"}</TableCell>
                  <TableCell className="text-sm">{r.referred_by_member ?? "Not given"}</TableCell>
                  <TableCell className="text-sm max-w-[260px] whitespace-pre-wrap break-words">{r.note ?? ""}</TableCell>
                  <TableCell><Badge variant={r.status === "new" ? "outline" : "default"}>{STATUS_LABEL[r.status]}</Badge></TableCell>
                  <TableCell className="text-right whitespace-nowrap space-x-1">
                    {r.status === "new" && (
                      <Button size="sm" disabled={setAccess.isPending} onClick={() => setAccess.mutate({ row: r, grant: true })}>Grant access</Button>
                    )}
                    {r.status === "invited" && r.invite_token && (
                      <>
                        <Button size="sm" variant="outline" onClick={async () => {
                          try { await navigator.clipboard.writeText(inviteLink(r.invite_token!)); toast.success("Private application link copied."); }
                          catch { toast.error(inviteLink(r.invite_token!)); }
                        }}><Copy className="h-3 w-3 mr-1" />Copy link</Button>
                        <Button size="sm" variant="ghost" disabled={setAccess.isPending} onClick={() => setAccess.mutate({ row: r, grant: false })}>Remove access</Button>
                      </>
                    )}
                    {r.status === "applied" && r.applied_at && <span className="text-xs text-muted-foreground">{when(r.applied_at)}</span>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
