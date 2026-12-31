import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Plus, Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";
import { toast } from "sonner";
import { format as fmtDate, addDays, parseISO } from "date-fns";
import { BookPTSessionDialog } from "@/components/admin/BookPTSessionDialog";
import { SellPTDialog } from "@/components/admin/SellPTDialog";
import { PT_FORMAT_LABEL, PtFormat, cancelOutcomeMessage } from "@/lib/ptFormat";
import { Link } from "react-router-dom";
import { usePTRequestHolds } from "@/hooks/pt/usePTSchedule";

interface Appt {
  id: string; user_id: string; instructor_id: string | null;
  format: PtFormat; starts_at: string; ends_at: string; duration_minutes: number;
  status: string; notes: string | null;
  payment_status?: string; amount_due_cents?: number; session_type_id?: string | null;
}

interface Person { name: string; email: string; }

export default function PersonalTrainingSchedule() {
  const qc = useQueryClient();
  const [date, setDate] = useState(fmtDate(new Date(), "yyyy-MM-dd"));
  const [trainerFilter, setTrainerFilter] = useState<string>("all");
  const [formatFilter, setFormatFilter] = useState<string>("all");
  const [bookOpen, setBookOpen] = useState(false);
  const [bookPreset, setBookPreset] = useState<{ id?: string; label?: string }>({});
  const [sellOpen, setSellOpen] = useState(false);
  const [sellPreset, setSellPreset] = useState<{ id: string; label: string } | undefined>();

  const startIso = useMemo(() => new Date(`${date}T00:00:00`).toISOString(), [date]);
  const endIso = useMemo(() => new Date(`${date}T23:59:59`).toISOString(), [date]);

  const { data: appts = [], isLoading } = useQuery({
    queryKey: ["pt-appointments", date, trainerFilter, formatFilter],
    queryFn: async () => {
      let q = (supabase as any).from("pt_appointments").select("*")
        .gte("starts_at", startIso).lte("starts_at", endIso)
        .order("starts_at", { ascending: true });
      if (trainerFilter !== "all") q = q.eq("instructor_id", trainerFilter);
      if (formatFilter !== "all") q = q.eq("format", formatFilter);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as Appt[];
    },
  });

  const { data: holdRows = [] } = usePTRequestHolds(startIso, endIso);
  const holds = holdRows.filter((h) => trainerFilter === "all" || h.trainer_id === trainerFilter);

  const userIds = useMemo(() => Array.from(new Set(appts.map((a) => a.user_id))), [appts]);
  const { data: people = {} } = useQuery({
    queryKey: ["pt-appt-people", userIds],
    enabled: userIds.length > 0,
    queryFn: async (): Promise<Record<string, Person>> => {
      const [{ data: profiles }, { data: members }] = await Promise.all([
        supabase.from("profiles").select("user_id, email, first_name, last_name").in("user_id", userIds),
        supabase.from("members").select("user_id, email, first_name, last_name").in("user_id", userIds),
      ]);
      const map: Record<string, Person> = {};
      (profiles ?? []).forEach((p: any) => { map[p.user_id] = { name: [p.first_name, p.last_name].filter(Boolean).join(" ") || p.email, email: p.email }; });
      (members ?? []).forEach((m: any) => { map[m.user_id] = { name: `${m.first_name ?? ""} ${m.last_name ?? ""}`.trim() || m.email, email: m.email }; });
      return map;
    },
  });

  const { data: instructors = [] } = useQuery({
    queryKey: ["pt-instructors"],
    queryFn: async () => {
      const { data } = await (supabase as any).rpc("get_public_instructors");
      return data ?? [];
    },
  });
  const { data: ptTrainers = [] } = useQuery({
    queryKey: ["pt-eligible-trainers-all"],
    queryFn: async () => {
      const { data } = await (supabase as any).rpc("get_pt_eligible_trainers");
      return data ?? [];
    },
  });
  const { data: sessionTypes = [] } = useQuery({
    queryKey: ["pt-session-type-capacity"],
    queryFn: async () => {
      const { data } = await (supabase as any).from("pt_session_types").select("id, format, capacity");
      return (data ?? []) as { id: string; format: string; capacity: number | null }[];
    },
  });
  const capacityFor = (a: Appt) => {
    const t = sessionTypes.find((x) => x.id === a.session_type_id);
    if (t?.capacity) return t.capacity;
    const sameFormat = sessionTypes.filter((x) => x.format === a.format).map((x) => x.capacity ?? 1);
    return sameFormat.length ? Math.max(...sameFormat) : a.format === "semi_private" ? 4 : 1;
  };
  const [showCancelled, setShowCancelled] = useState(false);
  const trainerMap = useMemo(() => {
    const m: Record<string, string> = {};
    (instructors as any[]).forEach((i) => { m[i.id] = `${i.first_name} ${i.last_name}`; });
    return m;
  }, [instructors]);

  async function cancelAppt(a: Appt) {
    const reason = window.prompt("Cancellation reason (optional)") ?? "";
    if (reason === null) return;
    const { data, error } = await (supabase as any).rpc("cancel_pt_appointment", {
      p_appointment_id: a.id, p_reason: reason || null,
    });
    if (error) return toast.error(error.message);
    const row = Array.isArray(data) ? data[0] : data;
    toast.success(cancelOutcomeMessage(row?.cancel_credit_outcome));
    qc.invalidateQueries({ queryKey: ["pt-appointments"] });
    qc.invalidateQueries({ queryKey: ["pt-passes"] });
  }


  async function setStatus(a: Appt, status: string) {
    const { error } = await (supabase as any).from("pt_appointments").update({ status }).eq("id", a.id);
    if (error) return toast.error(error.message);
    toast.success("Status updated");
    qc.invalidateQueries({ queryKey: ["pt-appointments"] });
  }

  const renderAppt = (a: Appt, compact = false) => {
              const p = people[a.user_id];
              const cancelled = a.status === "cancelled" || a.status === "late_cancel";
              return (
                <div key={a.id} className={`${compact ? "pl-28 pr-4 py-2" : "px-4 py-3"} flex items-center justify-between gap-3 ${cancelled ? "opacity-60" : ""}`}>
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {!compact && <div className="text-sm font-semibold tabular-nums w-20">
                      {fmtDate(parseISO(a.starts_at), "h:mm a")}
                    </div>}
                    <div className="min-w-0 flex-1">
                      <div className="font-medium truncate">{p?.name ?? a.user_id.slice(0, 8)}</div>
                      {!compact && <div className="text-xs text-muted-foreground truncate">
                        {PT_FORMAT_LABEL[a.format]} · {a.duration_minutes} min
                        {a.instructor_id && trainerMap[a.instructor_id] && ` · ${trainerMap[a.instructor_id]}`}
                        {!a.instructor_id && " · Any trainer"}
                      </div>}
                      {a.notes && <div className="text-xs text-muted-foreground italic truncate">{a.notes}</div>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {a.payment_status === "unpaid" && (
                      <Badge variant="destructive" className="text-[10px]">
                        Unpaid ${(((a.amount_due_cents ?? 0)) / 100).toFixed(0)}
                      </Badge>
                    )}
                    {a.payment_status === "pass" && <Badge variant="secondary" className="text-[10px]">Paid (package)</Badge>}
                    {a.payment_status === "paid" && <Badge variant="secondary" className="text-[10px]">Paid</Badge>}
                    {a.status !== "scheduled" && (
                      <Badge variant={a.status === "completed" ? "secondary" : "outline"} className="text-[10px]">
                        {({ completed: "Completed", cancelled: "Cancelled", late_cancel: "Late cancel", no_show: "No-show" } as Record<string, string>)[a.status] ?? a.status}
                      </Badge>
                    )}

                    {a.status === "scheduled" && (
                      <>
                        <Select value="" onValueChange={(v) => v && setStatus(a, v)}>
                          <SelectTrigger className="h-8 w-32 text-xs"><SelectValue placeholder="Mark as…" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="completed">Completed</SelectItem>
                            <SelectItem value="no_show">No-show</SelectItem>
                          </SelectContent>
                        </Select>
                        <Button size="sm" variant="ghost" onClick={() => cancelAppt(a)}>
                          <X className="h-3.5 w-3.5 mr-1" /> Cancel
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
  };

  return (
    <AdminLayout>
      <div className="p-6 max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-semibold flex items-center gap-2"><Calendar className="h-5 w-5" /> PT Schedule</h1>
            <p className="text-sm text-muted-foreground">Book Personal Training sessions and auto-deduct from packs.</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" asChild><Link to="/admin/personal-training/trainers">Edit trainer hours</Link></Button>
            <Button variant="outline" asChild><Link to="/admin/pt/schedule">Drag-to-move calendar</Link></Button>
            <Button variant="outline" asChild><Link to="/admin/personal-training/passes">Customers & Packs</Link></Button>
            <Button onClick={() => { setBookPreset({}); setBookOpen(true); }}>
              <Plus className="h-4 w-4 mr-2" /> Book Session
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <Button variant="outline" size="icon" onClick={() => setDate(fmtDate(addDays(parseISO(date), -1), "yyyy-MM-dd"))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-auto" />
          <Button variant="outline" size="icon" onClick={() => setDate(fmtDate(addDays(parseISO(date), 1), "yyyy-MM-dd"))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setDate(fmtDate(new Date(), "yyyy-MM-dd"))}>Today</Button>

          <Select value={trainerFilter} onValueChange={setTrainerFilter}>
            <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Any trainer</SelectItem>
              {(ptTrainers as any[]).map((i) => (<SelectItem key={i.id} value={i.id}>{i.first_name} {i.last_name}</SelectItem>))}
            </SelectContent>
          </Select>
          <Select value={formatFilter} onValueChange={setFormatFilter}>
            <SelectTrigger className="w-52"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All formats</SelectItem>
              {(Object.keys(PT_FORMAT_LABEL) as PtFormat[]).map((f) => (
                <SelectItem key={f} value={f}>{PT_FORMAT_LABEL[f]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-20"><Loader2 className="h-5 w-5 animate-spin" /></div>
        ) : appts.length === 0 && holds.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground border border-dashed rounded-lg">
            No sessions booked for {fmtDate(parseISO(date), "EEE, MMM d")}.
          </div>
        ) : (
          (() => {
            const active = appts.filter((a) => a.status !== "cancelled" && a.status !== "late_cancel");
            const cancelledList = appts.filter((a) => a.status === "cancelled" || a.status === "late_cancel");
            const byTrainer = new Map<string, Appt[]>();
            active.forEach((a) => { const k = a.instructor_id ?? "none"; byTrainer.set(k, [...(byTrainer.get(k) ?? []), a]); });
            const trainerName = (k: string) => k === "none" ? "No trainer assigned" : trainerMap[k] ?? "Trainer";
            let openSpots = 0;
            const groups = [...byTrainer.entries()].sort((x, y) => trainerName(x[0]).localeCompare(trainerName(y[0]))).map(([k, list]) => {
              const slots = new Map<string, Appt[]>();
              list.forEach((a) => { const sk = `${a.starts_at}|${a.format}`; slots.set(sk, [...(slots.get(sk) ?? []), a]); });
              const slotArr = [...slots.values()].sort((x, y) => x[0].starts_at.localeCompare(y[0].starts_at)).map((people) => {
                const cap = Math.max(capacityFor(people[0]), people.length);
                if (people[0].status === "scheduled") openSpots += cap - people.length;
                return { people, cap };
              });
              return { k, list, slotArr };
            });
            return (
              <div className="space-y-4">
                <div className="text-sm">
                  <strong>{active.length}</strong> booked · <strong>{openSpots}</strong> open spot{openSpots === 1 ? "" : "s"} · <strong>{holds.length}</strong> request{holds.length === 1 ? "" : "s"} waiting · <strong>{cancelledList.length}</strong> cancelled
                </div>
                {holds.length > 0 && (
                  <div className="border border-dashed rounded-lg bg-secondary/40">
                    <div className="px-4 py-2 text-sm font-semibold border-b border-dashed">Requests waiting for an answer — not booked yet</div>
                    {holds.map((h) => (
                      <div key={`req-${h.id}`} className="px-4 py-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="text-sm font-semibold tabular-nums w-20">{fmtDate(parseISO(h.starts_at), "h:mm a")}</div>
                          <div className="min-w-0 flex-1">
                            <div className="font-medium truncate">{h.client_name ?? "Client"}</div>
                            <div className="text-xs text-muted-foreground truncate">
                              {h.session_name ?? "Session"} · {h.duration_minutes} min
                              {h.trainer_id && trainerMap[h.trainer_id] ? ` · ${trainerMap[h.trainer_id]}` : " · Any trainer"}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Badge variant="outline" className="text-[10px] border-dashed">{h.request_status === "alternate_offered" ? "Time offered" : "Requested — not booked"}</Badge>
                          <Button size="sm" variant="outline" asChild><Link to="/admin/pt/requests">Review</Link></Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {groups.map(({ k, list, slotArr }) => (
                  <div key={k} className="border rounded-lg bg-card">
                    <div className="px-4 py-2 flex items-center justify-between border-b bg-muted/40">
                      <span className="font-semibold uppercase tracking-wide text-sm">{trainerName(k)}</span>
                      <span className="text-xs text-muted-foreground">{list.length} booked</span>
                    </div>
                    <div className="divide-y">
                      {slotArr.map(({ people, cap }) => {
                        const a0 = people[0];
                        const left = cap - people.length;
                        return (
                          <div key={a0.id}>
                            <div className="px-4 py-2 flex items-center gap-3 flex-wrap">
                              <div className="text-sm font-semibold tabular-nums w-20">{fmtDate(parseISO(a0.starts_at), "h:mm a")}</div>
                              <div className="text-sm text-muted-foreground flex-1">{PT_FORMAT_LABEL[a0.format]} · {a0.duration_minutes} min</div>
                              {cap > 1 && (
                                <Badge variant={left <= 0 ? "default" : "outline"} className="text-[10px]">
                                  {people.length} of {cap} · {left <= 0 ? "Full" : `${left} spot${left === 1 ? "" : "s"} open`}
                                </Badge>
                              )}
                            </div>
                            {people.map((a) => renderAppt(a, true))}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
                {cancelledList.length > 0 && (
                  <div className="border rounded-lg bg-card">
                    <button type="button" className="w-full text-left px-4 py-2 text-sm font-medium" onClick={() => setShowCancelled((v) => !v)}>
                      {showCancelled ? "▾" : "▸"} Cancelled today ({cancelledList.length})
                    </button>
                    {showCancelled && <div className="divide-y border-t">{cancelledList.map((a) => renderAppt(a))}</div>}
                  </div>
                )}
              </div>
            );
          })()
        )}
      </div>

      <BookPTSessionDialog
        open={bookOpen}
        onOpenChange={setBookOpen}
        presetUserId={bookPreset.id}
        presetUserName={bookPreset.label}
        presetDate={date}
        onSellPack={(id, label) => { setBookOpen(false); setSellPreset({ id, label }); setSellOpen(true); }}
      />
      <SellPTDialog
        open={sellOpen}
        onOpenChange={(v) => { setSellOpen(v); if (!v) setSellPreset(undefined); }}
        presetUserId={sellPreset?.id}
        presetUserName={sellPreset?.label}
      />
    </AdminLayout>
  );
}
