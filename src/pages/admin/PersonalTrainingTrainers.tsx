import { formatTime12h } from "@/lib/timeFormat";
import { TimeSelect12h } from "@/components/admin/TimeSelect12h";
import { PTSchedulingReadiness } from "@/components/admin/pt/PTSchedulingReadiness";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Loader2, Plus, Trash2, Users, StickyNote, Eye, EyeOff, Calendar, Ban, Sparkles,
  MoreVertical, Pencil, Power, PowerOff, UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { format as fmtDate, parseISO } from "date-fns";
import { Link } from "react-router-dom";
import { PT_FORMAT_LABEL, PT_FORMATS, PtFormat } from "@/lib/ptFormat";
import { TrainerFormDialog, TrainerFormValues } from "@/components/admin/pt/TrainerFormDialog";
import { PreviousRow, PreviousSection, UndoBar, removedLine, useRemovedSchedule, useScheduleRemoval } from "@/components/admin/pt/TrainerScheduleHistory";
import { datesIncludeWeekday, weekdayOfDate } from "@/lib/ptHoursDates";
import { detroitDay, exceptionPassed, hoursEnded, splitPast } from "@/lib/ptPastSchedule";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

interface Instructor {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone?: string | null;
  bio?: string | null;
  photo_url?: string | null;
  specialties?: string[] | null;
  pay_type?: string | null;
  hourly_rate?: number | null;
  default_per_class_rate?: number | null;
  is_master?: boolean;
  is_active: boolean;
  is_public_pt: boolean;
}
interface Availability {
  id: string; instructor_id: string; weekday: number; start_time: string; end_time: string;
  effective_start: string | null; effective_end: string | null; is_public: boolean; label: string | null;
}
interface Override {
  id: string; instructor_id: string; date: string; end_date: string | null; kind: "block" | "extra" | "replace";
  start_time: string | null; end_time: string | null; note: string | null;
  is_public: boolean; is_public_reason: boolean;
}
interface FormatRow { instructor_id: string; format: PtFormat; }
interface Note { id: string; scope: "shared" | "trainer"; instructor_id: string | null; body: string; created_by: string | null; created_at: string; updated_at: string; }

export default function PersonalTrainingTrainers() {
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showInactive, setShowInactive] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [formInitial, setFormInitial] = useState<Partial<TrainerFormValues> | null>(null);

  const { data: allInstructors = [], isLoading } = useQuery({
    queryKey: ["pt-trainers-list"],
    queryFn: async () => {
      // Email is staff-only; served through the SECURITY DEFINER staff RPC.
      const { data, error } = await (supabase as any).rpc("get_instructors_with_contact");
      if (error) throw error;
      return ((data ?? []) as any[])
        .sort((a, b) => String(a.first_name).localeCompare(String(b.first_name))) as Instructor[];
    },
  });

  // PT roster = instructors with PT service eligibility (class-only instructors stay in Classes).
  const { data: eligible = [] } = useQuery({
    queryKey: ["pt-eligible-trainers-all"],
    queryFn: async () => {
      const { data } = await (supabase as any).rpc("get_pt_eligible_trainers");
      return (data ?? []) as { id: string }[];
    },
  });
  const eligibleIds = useMemo(() => new Set(eligible.map((e) => e.id)), [eligible]);
  const instructors = useMemo(
    () => allInstructors.filter((i) => showInactive || (i.is_active && eligibleIds.has(i.id))),
    [allInstructors, showInactive, eligibleIds],
  );
  const inactiveCount = allInstructors.filter((i) => !i.is_active).length;

  const { data: packs = [] } = useQuery({
    queryKey: ["pt-packs-visibility-summary"],
    queryFn: async () => {
      const { data } = await (supabase as any).from("pt_packs").select("id, is_public, is_active");
      return (data ?? []) as { id: string; is_public: boolean; is_active: boolean }[];
    },
  });

  const publicPackCount = packs.filter((p) => p.is_public && p.is_active).length;
  const hiddenPackCount = packs.filter((p) => !p.is_public && p.is_active).length;
  const publicTrainerCount = allInstructors.filter((i) => i.is_active && i.is_public_pt).length;
  const hiddenTrainerCount = allInstructors.filter((i) => i.is_active && !i.is_public_pt).length;

  async function toggleTrainerPublic(t: Instructor, next: boolean) {
    const { error } = await supabase.from("instructors").update({ is_public_pt: next } as any).eq("id", t.id);
    if (error) return toast.error(error.message);
    toast.success(next ? "Trainer is now public" : "Trainer hidden from public");
    qc.invalidateQueries({ queryKey: ["pt-trainers-list"] });
  }

  async function setActive(t: Instructor, next: boolean) {
    if (!next && !confirm(`Deactivate ${t.first_name} ${t.last_name}? They'll be removed from booking and the public site, but all history stays.`)) return;
    const { error } = await supabase.from("instructors")
      .update({ is_active: next, ...(next ? {} : { is_public_pt: false }) } as any).eq("id", t.id);
    if (error) return toast.error(error.message);
    toast.success(next ? "Trainer reactivated" : "Trainer deactivated");
    qc.invalidateQueries({ queryKey: ["pt-trainers-list"] });
  }

  async function deleteTrainer(t: Instructor) {
    if (!confirm(`Permanently delete ${t.first_name} ${t.last_name}? This cannot be undone and is only allowed if they have no history.`)) return;
    const { data, error } = await (supabase as any).rpc("admin_delete_trainer", { _instructor_id: t.id });
    if (error) return toast.error(error.message);
    if (data && data.success === false) return toast.error(data.message ?? "Cannot delete this trainer");
    toast.success("Trainer deleted");
    if (selectedId === t.id) setSelectedId(null);
    qc.invalidateQueries({ queryKey: ["pt-trainers-list"] });
  }

  function openAdd() { setFormInitial(null); setFormOpen(true); }
  function openEdit(t: Instructor) {
    setFormInitial({
      id: t.id,
      first_name: t.first_name ?? "",
      last_name: t.last_name ?? "",
      email: t.email ?? "",
      phone: t.phone ?? "",
      bio: t.bio ?? "",
      photo_url: t.photo_url ?? "",
      specialties: (t.specialties ?? []).join(", "),
      is_public_pt: !!t.is_public_pt,
      is_master: !!t.is_master,
      pay_type: (t.pay_type as any) ?? "hourly",
      hourly_rate: String(t.hourly_rate ?? 0),
      default_per_class_rate: String(t.default_per_class_rate ?? 0),
    });
    setFormOpen(true);
  }

  const selected = instructors.find((i) => i.id === selectedId) ?? null;

  return (
    <AdminLayout>
      <div className="p-6 max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h1 className="text-2xl font-semibold flex items-center gap-2">
              <Users className="h-5 w-5" /> PT Trainers
            </h1>
            <p className="text-sm text-muted-foreground">
              Availability, formats, notes, and per-trainer public visibility.
            </p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button onClick={openAdd}><UserPlus className="h-4 w-4 mr-1" />Add trainer</Button>
            <Button variant="outline" asChild><Link to="/admin/personal-training/schedule">Schedule</Link></Button>
            <Button variant="outline" asChild><Link to="/admin/personal-training/passes">Customers &amp; Packs</Link></Button>
            <Button variant="outline" asChild><Link to="/admin/personal-training/packs">Packs &amp; Pricing</Link></Button>
          </div>
        </div>

        {/* Publishing summary */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <SummaryCard label="Public trainers" value={publicTrainerCount} icon={<Eye className="h-4 w-4" />} tone="ok" />
          <SummaryCard label="Hidden trainers" value={hiddenTrainerCount} icon={<EyeOff className="h-4 w-4" />} />
          <SummaryCard label="Public packs" value={publicPackCount} icon={<Eye className="h-4 w-4" />} tone="ok" />
          <SummaryCard label="Hidden packs" value={hiddenPackCount} icon={<EyeOff className="h-4 w-4" />} />
        </div>

        <PTSchedulingReadiness />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Shared notes */}
          <section className="lg:col-span-1 order-2 lg:order-1">
            <SharedNotesBoard />
          </section>

          {/* Trainer list */}
          <section className="lg:col-span-2 order-1 lg:order-2">
            <div className="flex items-center justify-between mb-3 gap-3 flex-wrap">
              <h2 className="font-serif text-xl">Trainers</h2>
              <div className="flex items-center gap-2">
                <Label htmlFor="show-inactive" className="text-xs text-muted-foreground">
                  Show inactive{inactiveCount ? ` (${inactiveCount})` : ""}
                </Label>
                <Switch id="show-inactive" checked={showInactive} onCheckedChange={setShowInactive} />
              </div>
            </div>

            {isLoading ? (
              <div className="flex justify-center py-20"><Loader2 className="h-5 w-5 animate-spin" /></div>
            ) : instructors.length === 0 ? (
              <div className="border border-dashed rounded-lg py-16 text-center text-sm text-muted-foreground">
                No trainers yet. Use “Add trainer” to create one.
              </div>
            ) : (
              <div className="border rounded-lg bg-card divide-y">
                {instructors.map((t) => (
                  <div key={t.id} className={`px-4 py-3 flex items-center gap-3 ${t.is_active ? "" : "opacity-60"}`}>
                    <button onClick={() => setSelectedId(t.id)} className="flex-1 min-w-0 text-left hover:opacity-80">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium">{t.first_name} {t.last_name}</span>
                        {!t.is_active && <Badge variant="outline" className="text-[10px]">Inactive</Badge>}
                        {t.is_master && <Badge variant="secondary" className="text-[10px]">Master</Badge>}
                        {t.is_public_pt ? (
                          <Badge variant="secondary" className="text-[10px] gap-1"><Eye className="h-3 w-3" /> Public</Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] gap-1"><EyeOff className="h-3 w-3" /> Hidden</Badge>
                        )}
                      </div>
                      {t.email && <div className="text-xs text-muted-foreground truncate">{t.email}</div>}
                    </button>
                    <div className="flex items-center gap-2 shrink-0">
                      <Label htmlFor={`pub-${t.id}`} className="text-xs text-muted-foreground hidden sm:inline">Public</Label>
                      <Switch id={`pub-${t.id}`} checked={t.is_public_pt} disabled={!t.is_active}
                        onCheckedChange={(v) => toggleTrainerPublic(t, v)} />
                      <Button size="sm" variant="ghost" onClick={() => setSelectedId(t.id)}>Manage</Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button size="sm" variant="ghost" aria-label={`Actions for ${t.first_name} ${t.last_name}`}>
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => openEdit(t)}>
                            <Pencil className="h-3.5 w-3.5 mr-2" /> Edit profile
                          </DropdownMenuItem>
                          {t.is_active ? (
                            <DropdownMenuItem onClick={() => setActive(t, false)}>
                              <PowerOff className="h-3.5 w-3.5 mr-2" /> Deactivate
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem onClick={() => setActive(t, true)}>
                              <Power className="h-3.5 w-3.5 mr-2" /> Reactivate
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => deleteTrainer(t)}>
                            <Trash2 className="h-3.5 w-3.5 mr-2" /> Delete permanently
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <TrainerFormDialog open={formOpen} onOpenChange={setFormOpen} initial={formInitial} />

      <TrainerDetailSheet
        trainer={selected}
        open={!!selected}
        onOpenChange={(v) => { if (!v) setSelectedId(null); }}
      />
    </AdminLayout>
  );
}

function SummaryCard({ label, value, icon, tone }: { label: string; value: number; icon: React.ReactNode; tone?: "ok" }) {
  return (
    <div className={`rounded-lg border p-4 bg-card ${tone === "ok" ? "border-primary/30" : ""}`}>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">{icon}{label}</div>
      <div className="text-2xl font-semibold mt-1 tabular-nums">{value}</div>
    </div>
  );
}

/* ---------------- Shared notes ---------------- */

function SharedNotesBoard() {
  const qc = useQueryClient();
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);

  const { data: notes = [], isLoading } = useQuery({
    queryKey: ["pt-notes-shared"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("pt_notes").select("*").eq("scope", "shared").order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Note[];
    },
  });

  async function add() {
    if (!body.trim()) return;
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await (supabase as any).from("pt_notes").insert({
        scope: "shared", instructor_id: null, body: body.trim(), created_by: user?.id ?? null,
      });
      if (error) throw error;
      setBody("");
      qc.invalidateQueries({ queryKey: ["pt-notes-shared"] });
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to add note");
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    if (!confirm("Delete this note?")) return;
    const { error } = await (supabase as any).from("pt_notes").delete().eq("id", id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["pt-notes-shared"] });
  }

  return (
    <div className="border rounded-lg bg-card">
      <div className="px-4 py-3 border-b flex items-center gap-2">
        <StickyNote className="h-4 w-4" />
        <h2 className="font-serif text-lg">PT notes</h2>
        <span className="text-xs text-muted-foreground ml-auto">Admin-only</span>
      </div>
      <div className="p-3 space-y-2 border-b">
        <Textarea rows={3} placeholder="Anything you need to remember…" value={body} onChange={(e) => setBody(e.target.value)} />
        <div className="flex justify-end">
          <Button size="sm" onClick={add} disabled={saving || !body.trim()}>
            {saving && <Loader2 className="h-3 w-3 mr-1 animate-spin" />} Add note
          </Button>
        </div>
      </div>
      <div className="max-h-[420px] overflow-y-auto">
        {isLoading ? (
          <div className="flex justify-center py-8"><Loader2 className="h-4 w-4 animate-spin" /></div>
        ) : notes.length === 0 ? (
          <div className="px-4 py-6 text-sm text-muted-foreground text-center">No notes yet.</div>
        ) : notes.map((n) => (
          <div key={n.id} className="px-4 py-3 border-b last:border-0 group">
            <div className="text-sm whitespace-pre-wrap">{n.body}</div>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-[11px] text-muted-foreground">{fmtDate(parseISO(n.created_at), "MMM d, yyyy · h:mm a")}</span>
              <Button size="sm" variant="ghost" className="h-6 px-2 ml-auto opacity-0 group-hover:opacity-100"
                onClick={() => remove(n.id)}>
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Trainer detail sheet ---------------- */

function TrainerDetailSheet({
  trainer, open, onOpenChange,
}: { trainer: Instructor | null; open: boolean; onOpenChange: (v: boolean) => void }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-2xl overflow-y-auto">
        {trainer && (
          <>
            <SheetHeader>
              <SheetTitle className="flex items-center gap-2">
                <Sparkles className="h-4 w-4" /> {trainer.first_name} {trainer.last_name}
              </SheetTitle>
              <SheetDescription>{trainer.email}</SheetDescription>
            </SheetHeader>
            <Tabs defaultValue="availability" className="mt-4">
              <TabsList className="grid grid-cols-4 w-full">
                <TabsTrigger value="availability"><Calendar className="h-3.5 w-3.5 mr-1" />Availability</TabsTrigger>
                <TabsTrigger value="overrides"><Ban className="h-3.5 w-3.5 mr-1" />Time off</TabsTrigger>
                <TabsTrigger value="formats">Formats</TabsTrigger>
                <TabsTrigger value="notes"><StickyNote className="h-3.5 w-3.5 mr-1" />Notes</TabsTrigger>
              </TabsList>
              <TabsContent value="availability" className="pt-4"><AvailabilityEditor trainer={trainer} /></TabsContent>
              <TabsContent value="overrides" className="pt-4"><OverridesEditor trainer={trainer} /></TabsContent>
              <TabsContent value="formats" className="pt-4"><FormatsEditor trainer={trainer} /></TabsContent>
              <TabsContent value="notes" className="pt-4"><TrainerNotes trainer={trainer} /></TabsContent>
            </Tabs>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

/* Availability */
function AvailabilityEditor({ trainer }: { trainer: Instructor }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!editingId) return;
    editorRef.current?.scrollIntoView({ block: "start", behavior: "instant" });
    editorRef.current?.focus({ preventScroll: true });
  }, [editingId]);
  const qc = useQueryClient();
  const [weekday, setWeekday] = useState(1);
  const [start, setStart] = useState("08:00");
  const [end, setEnd] = useState("12:00");
  const [effStart, setEffStart] = useState("");
  const [effEnd, setEffEnd] = useState("");
  const [label, setLabel] = useState("");
  const [isPublic, setIsPublic] = useState(true);
  const [saving, setSaving] = useState(false);

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["pt-availability", trainer.id],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("pt_trainer_availability")
        .select("*").eq("instructor_id", trainer.id)
        .order("weekday").order("start_time");
      if (error) throw error;
      return (data ?? []) as Availability[];
    },
  });

  const saveWindow = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const table = (supabase as any).from("pt_trainer_availability");
      const request = editingId
        ? table.update(payload).eq("id", editingId).eq("instructor_id", trainer.id)
        : table.insert(payload);
      const { error } = await request.select("id").single();
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("pt-") }),
  });
  function cancelEdit() {
    setEditingId(null); setWeekday(1); setStart("08:00"); setEnd("12:00");
    setEffStart(""); setEffEnd(""); setLabel(""); setIsPublic(true);
  }
  function edit(a: Availability) {
    setEditingId(a.id); setWeekday(a.weekday); setStart(a.start_time.slice(0, 5)); setEnd(a.end_time.slice(0, 5));
    setEffStart(a.effective_start ?? ""); setEffEnd(a.effective_end ?? ""); setLabel(a.label ?? ""); setIsPublic(a.is_public);
  }
  async function add() {
    if (end <= start) return toast.error("End time must be after start");
    if (effStart && effEnd && effEnd < effStart) return toast.error("End date must be on or after start date");
    if (!datesIncludeWeekday(effStart, effEnd, weekday)) {
      return toast.error(`Those dates don't include a ${WEEKDAYS[weekday]}, so these hours would never apply. Change the day or the dates.`);
    }
    setSaving(true);
    try {
      await saveWindow.mutateAsync({
        instructor_id: trainer.id, weekday, start_time: start, end_time: end,
        effective_start: effStart || null, effective_end: effEnd || null,
        is_public: isPublic, label: label.trim() || null,
      });
      toast.success(editingId ? "Weekly hours updated" : "Weekly hours added");
      cancelEdit();
    } catch (e: any) { toast.error(e?.message ?? "Failed"); } finally { setSaving(false); }
  }
  const { remove, restore, justRemoved } = useScheduleRemoval(trainer.id, "pt_trainer_availability");
  const { data: removed = [] } = useRemovedSchedule<Availability>(trainer.id, "pt_trainer_availability");
  const hoursText = (a: Pick<Availability, "weekday" | "start_time" | "end_time">) =>
    `${WEEKDAYS[a.weekday]} ${formatTime12h(a.start_time)} – ${formatTime12h(a.end_time)}`;
  const datesText = (a: Pick<Availability, "effective_start" | "effective_end">) =>
    a.effective_start || a.effective_end
      ? `${a.effective_start ? fmtDate(parseISO(a.effective_start), "MMM d, yyyy") : "Always"} – ${a.effective_end ? fmtDate(parseISO(a.effective_end), "MMM d, yyyy") : "ongoing"}`
      : "Ongoing";
  function addAgain(a: Availability) {
    setEditingId(null); setWeekday(a.weekday); setStart(a.start_time.slice(0, 5)); setEnd(a.end_time.slice(0, 5));
    setEffStart(""); setEffEnd(""); setLabel(a.label ?? ""); setIsPublic(a.is_public);
    editorRef.current?.scrollIntoView({ block: "start" });
    editorRef.current?.focus({ preventScroll: true });
    toast("Times filled in above. Choose the dates, then tap Add window.");
  }
  async function togglePublic(a: Availability, next: boolean) {
    const { error } = await (supabase as any).from("pt_trainer_availability")
      .update({ is_public: next }).eq("id", a.id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["pt-availability", trainer.id] });
  }

  const today = detroitDay();
  const { current, past: ended } = useMemo(() => splitPast(rows, (r) => hoursEnded(r, today)), [rows, today]);
  const grouped = useMemo(() => {
    const m: Record<number, Availability[]> = {};
    current.forEach((r) => { (m[r.weekday] ||= []).push(r); });
    return m;
  }, [current]);

  function status(a: Availability): "active" | "scheduled" | "ended" {
    if (a.effective_end && a.effective_end < today) return "ended";
    if (a.effective_start && a.effective_start > today) return "scheduled";
    return "active";
  }

  return (
    <div className="space-y-4">
      <div ref={editorRef} tabIndex={-1} aria-label="Weekly hours editor" className="border rounded-md p-3 space-y-3 bg-muted/30 scroll-mt-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <div className="text-xs font-medium">{editingId ? "Edit weekly window" : "Add weekly window"}</div>
        <div className="grid grid-cols-3 gap-2 items-end">
          <div>
            <Label className="text-xs">Day</Label>
            <Select value={String(weekday)} onValueChange={(v) => setWeekday(parseInt(v, 10))}>
              <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                {WEEKDAYS.map((d, i) => <SelectItem key={i} value={String(i)}>{d}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div><Label className="text-xs">Start</Label><TimeSelect12h value={start} onChange={setStart} ariaLabel="Start time" /></div>
          <div><Label className="text-xs">End</Label><TimeSelect12h value={end} onChange={setEnd} ariaLabel="End time" /></div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label className="text-xs">Starts on (optional)</Label>
            <Input aria-label="Starts on (optional)" type="date" value={effStart} onChange={(e) => { setEffStart(e.target.value); const d = weekdayOfDate(e.target.value); if (d !== null) setWeekday(d); }} />
          </div>
          <div>
            <Label className="text-xs">Ends on (optional)</Label>
            <Input aria-label="Ends on (optional)" type="date" value={effEnd} onChange={(e) => setEffEnd(e.target.value)} />
          </div>
        </div>
        <p className="text-[11px] text-muted-foreground">Leave dates empty for an ongoing weekly window. Choosing a start date sets the day to match.</p>
        <div>
          <Label className="text-xs">Label (optional)</Label>
          <Input aria-label="Label (optional)" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Summer hours" />
        </div>
        <div className="flex items-center justify-between border rounded-md px-3 py-2 bg-background">
          <div>
            <div className="text-sm font-medium">Visible to public</div>
            <div className="text-[11px] text-muted-foreground">Off = staff can still book clients into it.</div>
          </div>
          <Switch checked={isPublic} onCheckedChange={setIsPublic} />
        </div>
        <div className="flex justify-end gap-2">
          {editingId && <Button size="sm" variant="outline" onClick={cancelEdit} disabled={saving}>Cancel edit</Button>}
          <Button size="sm" onClick={add} disabled={saving}>{editingId ? "Save changes" : "Add window"}</Button>
        </div>
      </div>

      <UndoBar removed={justRemoved} onUndo={restore} />
      {isLoading ? <div className="flex justify-center py-4"><Loader2 className="h-4 w-4 animate-spin" /></div> :
        current.length === 0 ? <div className="text-sm text-muted-foreground text-center py-4">No current availability set.</div> :
        <div className="border rounded-md divide-y">
          {WEEKDAYS.map((d, i) => (grouped[i] ?? []).length === 0 ? null : (
            <div key={i} className="px-3 py-2">
              <div className="text-xs font-medium text-muted-foreground mb-1">{d}</div>
              {(grouped[i] ?? []).map((a) => {
                const st = status(a);
                return (
                  <div key={a.id} className={`flex items-center gap-2 text-sm py-1 ${st === "ended" ? "opacity-50" : ""} ${editingId === a.id ? "bg-accent/10 rounded-md" : ""}`}>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="tabular-nums">{formatTime12h(a.start_time)} – {formatTime12h(a.end_time)}</span>
                        {a.is_public ? (
                          <Badge variant="secondary" className="text-[10px] gap-1"><Eye className="h-3 w-3" />Public</Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px] gap-1"><EyeOff className="h-3 w-3" />Internal</Badge>
                        )}
                        {st === "scheduled" && <Badge variant="outline" className="text-[10px]">Scheduled</Badge>}
                        {st === "ended" && <Badge variant="outline" className="text-[10px]">Ended</Badge>}
                      </div>
                      {(a.effective_start || a.effective_end || a.label) && (
                        <div className="text-[11px] text-muted-foreground">
                          {a.label && <span>{a.label}</span>}
                          {a.label && (a.effective_start || a.effective_end) && " · "}
                          {(a.effective_start || a.effective_end) && (
                            <span>
                              {a.effective_start ? fmtDate(parseISO(a.effective_start), "MMM d, yyyy") : "Always"}
                              {" – "}
                              {a.effective_end ? fmtDate(parseISO(a.effective_end), "MMM d, yyyy") : "ongoing"}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    <Switch checked={a.is_public} onCheckedChange={(v) => togglePublic(a, v)}
                      aria-label="Visible to public" />
                    <Button size="sm" variant="outline" disabled={saving} onClick={() => edit(a)} aria-label={`Edit ${WEEKDAYS[a.weekday]} ${formatTime12h(a.start_time)} weekly hours`}><Pencil className="h-3 w-3 mr-1" />Edit</Button>
                    <Button size="sm" variant="ghost" disabled={saving || editingId === a.id} onClick={() => remove(a.id, `${hoursText(a)} (${datesText(a)})`)} aria-label={`Remove ${hoursText(a)} weekly hours`}><Trash2 className="h-3 w-3" /></Button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      }
      <PreviousSection title="Previous hours" count={ended.length + removed.length}>
        {removed.map((r) => (
          <PreviousRow key={r.historyId} primary={hoursText(r.row)}
            secondary={`${datesText(r.row)} · ${r.row.is_public ? "Public" : "Internal"} · ${removedLine(r)}`}
            onAddAgain={() => addAgain(r.row)} onRestore={() => restore(r.historyId)} />
        ))}
        {[...ended].sort((a, z) => (z.effective_end ?? "").localeCompare(a.effective_end ?? "")).map((a) => (
          <PreviousRow key={a.id} primary={hoursText(a)}
            secondary={`${datesText(a)} · ${a.is_public ? "Public" : "Internal"}${a.label ? ` · ${a.label}` : ""} · Ended`}
            onAddAgain={() => addAgain(a)} />
        ))}
      </PreviousSection>
    </div>
  );
}

/* Time off & blocks */
function OverridesEditor({ trainer }: { trainer: Instructor }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!editingId) return;
    editorRef.current?.scrollIntoView({ block: "start", behavior: "instant" });
    editorRef.current?.focus({ preventScroll: true });
  }, [editingId]);
  const qc = useQueryClient();
  const [date, setDate] = useState(fmtDate(new Date(), "yyyy-MM-dd"));
  const [endDate, setEndDate] = useState("");
  const [kind, setKind] = useState<"block" | "extra" | "replace">("block");
  const [allDay, setAllDay] = useState(true);
  const [start, setStart] = useState("08:00");
  const [end, setEnd] = useState("12:00");
  const [note, setNote] = useState("");
  const [publicReason, setPublicReason] = useState(false);
  const [isPublic, setIsPublic] = useState(true);
  const [saving, setSaving] = useState(false);

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["pt-overrides", trainer.id],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("pt_trainer_overrides")
        .select("*").eq("instructor_id", trainer.id).order("date");
      if (error) throw error;
      return (data ?? []) as Override[];
    },
  });

  const saveException = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const table = (supabase as any).from("pt_trainer_overrides");
      const request = editingId
        ? table.update(payload).eq("id", editingId).eq("instructor_id", trainer.id)
        : table.insert(payload);
      const { error } = await request.select("id").single();
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("pt-") }),
  });
  function cancelEdit() {
    setEditingId(null); setDate(fmtDate(new Date(), "yyyy-MM-dd")); setEndDate(""); setKind("block");
    setAllDay(true); setStart("08:00"); setEnd("12:00"); setNote(""); setPublicReason(false); setIsPublic(true);
  }
  function edit(o: Override) {
    setEditingId(o.id); setDate(o.date); setEndDate(o.end_date ?? ""); setKind(o.kind);
    setAllDay(!o.start_time || !o.end_time); setStart(o.start_time?.slice(0, 5) ?? "08:00");
    setEnd(o.end_time?.slice(0, 5) ?? "12:00"); setNote(o.note ?? "");
    setPublicReason(o.is_public_reason); setIsPublic(o.is_public);
  }
  async function add() {
    if (endDate && endDate < date) return toast.error("End date must be on or after the start date");
    const timed = kind === "extra" || !allDay;
    if (timed && end <= start) return toast.error("End time must be after start");
    setSaving(true);
    try {
      const payload: any = {
        instructor_id: trainer.id,
        date,
        end_date: endDate || null,
        kind,
        note: note.trim() || null,
        is_public: kind === "extra" ? isPublic : true,
        is_public_reason: kind === "block" ? publicReason : false,
        start_time: timed ? start : null,
        end_time: timed ? end : null,
      };
      await saveException.mutateAsync(payload);
      toast.success(editingId ? "Date exception updated" : "Date exception added");
      cancelEdit();
    } catch (e: any) { toast.error(e?.message ?? "Failed"); } finally { setSaving(false); }
  }
  const { remove, restore, justRemoved } = useScheduleRemoval(trainer.id, "pt_trainer_overrides");
  const { data: removed = [] } = useRemovedSchedule<Override>(trainer.id, "pt_trainer_overrides");
  const today = detroitDay();
  const { current, past: passed } = useMemo(() => splitPast(rows, (o) => exceptionPassed(o, today)), [rows, today]);
  const kindText = (o: Pick<Override, "kind">) => o.kind === "block" ? "Blocked" : o.kind === "replace" ? "Changed hours" : "Extra";
  const whenText = (o: Pick<Override, "date" | "end_date">) =>
    `${fmtDate(parseISO(o.date), "EEE, MMM d, yyyy")}${o.end_date && o.end_date !== o.date ? ` – ${fmtDate(parseISO(o.end_date), "EEE, MMM d, yyyy")}` : ""}`;
  const timeText = (o: Pick<Override, "kind" | "start_time" | "end_time">) =>
    o.start_time && o.end_time ? `${formatTime12h(o.start_time)} – ${formatTime12h(o.end_time)}` : "All day";
  function addAgain(o: Override) {
    setEditingId(null); setDate(today); setEndDate(""); setKind(o.kind);
    setAllDay(!o.start_time || !o.end_time); setStart(o.start_time?.slice(0, 5) ?? "08:00");
    setEnd(o.end_time?.slice(0, 5) ?? "12:00"); setNote(o.note ?? "");
    setPublicReason(o.is_public_reason); setIsPublic(o.is_public);
    editorRef.current?.scrollIntoView({ block: "start" });
    editorRef.current?.focus({ preventScroll: true });
    toast("Details filled in above. Choose the dates, then tap Add.");
  }
  async function toggleReason(o: Override, next: boolean) {
    const { error } = await (supabase as any).from("pt_trainer_overrides")
      .update({ is_public_reason: next }).eq("id", o.id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["pt-overrides", trainer.id] });
  }

  return (
    <div className="space-y-4">
      <div ref={editorRef} tabIndex={-1} aria-label="Date exception editor" className="border rounded-md p-3 space-y-3 bg-muted/30 scroll-mt-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <div className="text-xs font-medium">{editingId ? "Edit time off or an extra window" : "Add time off or an extra window"}</div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label className="text-xs">Kind</Label>
            <Select value={kind} onValueChange={(v) => setKind(v as any)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="block">Block (time off)</SelectItem>
                <SelectItem value="extra">Extra window</SelectItem>
                <SelectItem value="replace">Different hours (replaces normal week)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {(kind === "block" || kind === "replace") && (
            <div className="flex items-end">
              <label className="flex items-center gap-2 text-sm border rounded-md px-3 py-2 w-full bg-background cursor-pointer">
                <Checkbox checked={allDay} onCheckedChange={(v) => setAllDay(!!v)} />
                {kind === "replace" ? "Unavailable all day" : "All day"}
              </label>
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label className="text-xs">From date</Label>
            <Input aria-label="From date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">To date (optional)</Label>
            <Input aria-label="To date (optional)" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </div>
        </div>
        {(kind === "extra" || !allDay) && (
          <div className="grid grid-cols-2 gap-2">
            <div><Label className="text-xs">Start</Label><TimeSelect12h value={start} onChange={setStart} ariaLabel="Start time" /></div>
            <div><Label className="text-xs">End</Label><TimeSelect12h value={end} onChange={setEnd} ariaLabel="End time" /></div>
          </div>
        )}
        <div>
          <Label className="text-xs">{kind === "block" ? "Reason (optional)" : "Note (optional)"}</Label>
          <Input aria-label={kind === "block" ? "Reason (optional)" : "Note (optional)"} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Vacation" />
        </div>
        {kind === "block" ? (
          <div className="flex items-center justify-between border rounded-md px-3 py-2 bg-background">
            <div>
              <div className="text-sm font-medium">Show reason publicly</div>
              <div className="text-[11px] text-muted-foreground">Off = booking page just says “Unavailable”.</div>
            </div>
            <Switch checked={publicReason} onCheckedChange={setPublicReason} />
          </div>
        ) : (
          <div className="flex items-center justify-between border rounded-md px-3 py-2 bg-background">
            <div>
              <div className="text-sm font-medium">Visible to public</div>
              <div className="text-[11px] text-muted-foreground">Off = internal-only extra hours.</div>
            </div>
            <Switch checked={isPublic} onCheckedChange={setIsPublic} />
          </div>
        )}
        <div className="flex justify-end gap-2">
          {editingId && <Button size="sm" variant="outline" onClick={cancelEdit} disabled={saving}>Cancel edit</Button>}
          <Button size="sm" onClick={add} disabled={saving}>{editingId ? "Save changes" : "Add"}</Button>
        </div>
      </div>

      <UndoBar removed={justRemoved} onUndo={restore} />
      {isLoading ? <div className="flex justify-center py-4"><Loader2 className="h-4 w-4 animate-spin" /></div> :
        current.length === 0 ? <div className="text-sm text-muted-foreground text-center py-4">No upcoming time off or extra windows.</div> :
        <div className="border rounded-md divide-y">
          {current.map((o) => (
            <div key={o.id} className="px-3 py-2 flex items-center gap-2">
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium flex items-center gap-2 flex-wrap">
                  <span>
                    {fmtDate(parseISO(o.date), "EEE, MMM d, yyyy")}
                    {o.end_date && o.end_date !== o.date && ` – ${fmtDate(parseISO(o.end_date), "EEE, MMM d, yyyy")}`}
                  </span>
                  <Badge variant={o.kind === "block" ? "destructive" : "secondary"} className="text-[10px]">
                    {o.kind === "block" ? "Blocked" : o.kind === "replace" ? "Changed hours" : "Extra"}
                  </Badge>
                  {o.kind === "extra" && !o.is_public && (
                    <Badge variant="outline" className="text-[10px] gap-1"><EyeOff className="h-3 w-3" />Internal</Badge>
                  )}
                </div>
                <div className="text-xs text-muted-foreground">
                  {o.start_time && o.end_time
                    ? `${formatTime12h(o.start_time)} – ${formatTime12h(o.end_time)}`
                    : o.kind === "block" ? "All day" : o.kind === "replace" ? "Unavailable all day" : ""}
                  {o.note && ` · ${o.note}`}
                  {o.kind === "block" && o.note && (o.is_public_reason ? " (shown publicly)" : " (internal)")}
                </div>
              </div>
              {o.kind === "block" && (
                <div className="flex items-center gap-1 shrink-0">
                  <Label className="text-[10px] text-muted-foreground hidden sm:inline">Public reason</Label>
                  <Switch checked={o.is_public_reason} onCheckedChange={(v) => toggleReason(o, v)}
                    aria-label="Show reason publicly" />
                </div>
              )}
              <Button size="sm" variant="outline" disabled={saving} onClick={() => edit(o)} aria-label={`Edit ${fmtDate(parseISO(o.date), "MMM d, yyyy")} exception`}><Pencil className="h-3 w-3 mr-1" />Edit</Button>
              <Button size="sm" variant="ghost" disabled={saving || editingId === o.id} onClick={() => remove(o.id, `${kindText(o)} ${whenText(o)} (${timeText(o)})`)} aria-label={`Remove ${fmtDate(parseISO(o.date), "MMM d, yyyy")} exception`}><Trash2 className="h-3 w-3" /></Button>
            </div>
          ))}
        </div>
      }
      <PreviousSection title="Previous time off and extra windows" count={passed.length + removed.length}>
        {removed.map((r) => (
          <PreviousRow key={r.historyId} primary={`${kindText(r.row)} · ${whenText(r.row)}`}
            secondary={`${timeText(r.row)}${r.row.note ? ` · ${r.row.note}` : ""} · ${removedLine(r)}`}
            onAddAgain={() => addAgain(r.row)} onRestore={() => restore(r.historyId)} />
        ))}
        {[...passed].sort((a, z) => z.date.localeCompare(a.date)).map((o) => (
          <PreviousRow key={o.id} primary={`${kindText(o)} · ${whenText(o)}`}
            secondary={`${timeText(o)}${o.note ? ` · ${o.note}` : ""} · Passed`}
            onAddAgain={() => addAgain(o)} />
        ))}
      </PreviousSection>
    </div>
  );
}

/* Formats */
function FormatsEditor({ trainer }: { trainer: Instructor }) {
  const qc = useQueryClient();
  const [saving, setSaving] = useState(false);

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["pt-formats", trainer.id],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("pt_trainer_formats")
        .select("*").eq("instructor_id", trainer.id);
      if (error) throw error;
      return (data ?? []) as FormatRow[];
    },
  });

  const active = new Set(rows.map((r) => r.format));

  async function toggle(f: PtFormat, next: boolean) {
    setSaving(true);
    try {
      if (next) {
        const { error } = await (supabase as any).from("pt_trainer_formats").insert({ instructor_id: trainer.id, format: f });
        if (error && !String(error.message).includes("duplicate")) throw error;
      } else {
        const { error } = await (supabase as any).from("pt_trainer_formats").delete()
          .eq("instructor_id", trainer.id).eq("format", f);
        if (error) throw error;
      }
      qc.invalidateQueries({ queryKey: ["pt-formats", trainer.id] });
    } catch (e: any) { toast.error(e?.message ?? "Failed"); } finally { setSaving(false); }
  }

  if (isLoading) return <div className="flex justify-center py-4"><Loader2 className="h-4 w-4 animate-spin" /></div>;

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">Which formats this trainer teaches.</p>
      {PT_FORMATS.map((f) => (
        <label key={f} className="flex items-center gap-3 border rounded-md p-3 cursor-pointer hover:bg-muted/50">
          <Checkbox checked={active.has(f)} onCheckedChange={(v) => toggle(f, !!v)} disabled={saving} />
          <span className="text-sm font-medium">{PT_FORMAT_LABEL[f]}</span>
        </label>
      ))}
    </div>
  );
}

/* Per-trainer notes */
function TrainerNotes({ trainer }: { trainer: Instructor }) {
  const qc = useQueryClient();
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);

  const { data: notes = [], isLoading } = useQuery({
    queryKey: ["pt-notes-trainer", trainer.id],
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("pt_notes")
        .select("*").eq("scope", "trainer").eq("instructor_id", trainer.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Note[];
    },
  });

  async function add() {
    if (!body.trim()) return;
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await (supabase as any).from("pt_notes").insert({
        scope: "trainer", instructor_id: trainer.id, body: body.trim(), created_by: user?.id ?? null,
      });
      if (error) throw error;
      setBody("");
      qc.invalidateQueries({ queryKey: ["pt-notes-trainer", trainer.id] });
    } catch (e: any) { toast.error(e?.message ?? "Failed"); } finally { setSaving(false); }
  }
  async function remove(id: string) {
    if (!confirm("Delete this note?")) return;
    const { error } = await (supabase as any).from("pt_notes").delete().eq("id", id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["pt-notes-trainer", trainer.id] });
  }

  return (
    <div className="space-y-3">
      <div className="border rounded-md p-3 space-y-2 bg-muted/30">
        <Textarea rows={3} placeholder={`Notes about ${trainer.first_name}…`} value={body} onChange={(e) => setBody(e.target.value)} />
        <div className="flex justify-end">
          <Button size="sm" onClick={add} disabled={saving || !body.trim()}>
            {saving && <Loader2 className="h-3 w-3 mr-1 animate-spin" />} Add note
          </Button>
        </div>
      </div>
      {isLoading ? <div className="flex justify-center py-4"><Loader2 className="h-4 w-4 animate-spin" /></div> :
        notes.length === 0 ? <div className="text-sm text-muted-foreground text-center py-4">No notes yet.</div> :
        <div className="border rounded-md divide-y">
          {notes.map((n) => (
            <div key={n.id} className="px-3 py-2 group">
              <div className="text-sm whitespace-pre-wrap">{n.body}</div>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-[11px] text-muted-foreground">{fmtDate(parseISO(n.created_at), "MMM d, yyyy · h:mm a")}</span>
                <Button size="sm" variant="ghost" className="h-6 px-2 ml-auto opacity-0 group-hover:opacity-100"
                  onClick={() => remove(n.id)}>
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      }
    </div>
  );
}
