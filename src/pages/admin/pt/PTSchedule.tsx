import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format as fmtDate, addDays, parseISO, startOfWeek } from "date-fns";
import { fromZonedTime, formatInTimeZone } from "date-fns-tz";
import { ChevronLeft, ChevronRight, MapPin, Plus, Search } from "lucide-react";
import { PT_FORMAT_LABEL, formatCents } from "@/lib/ptFormat";
import { PTShell, PTPageHeader, PTCard, PTEmpty, PTBadge, ptButtonClass } from "@/components/admin/pt/PTUI";
import { usePTPeople, usePTTrainerMap, usePTTrainers } from "@/hooks/pt/usePTPortal";
import {
  PTScheduleAppointment, PT_LIFECYCLE_LABEL, PT_LIFECYCLE_STYLE, ptLifecycle,
  usePTLookupMaps, usePTScheduleAppointments, usePTRequestHolds, type PTRequestHold,
} from "@/hooks/pt/usePTSchedule";
import { PTAppointmentDrawer } from "@/components/admin/pt/PTAppointmentDrawer";
import { PTRequestPanel } from "@/pages/admin/pt/PTRequests";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { PTNeedsCheckout } from "@/components/admin/pt/PTNeedsCheckout";
import { BookPTSessionDialog } from "@/components/admin/BookPTSessionDialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { PTSlotCard, usePTWaitlistEntries } from "@/components/admin/pt/PTSlotCard";
import { buildWaitlistSlots } from "@/lib/ptSlots";
import { dayFrom } from "@/lib/recordLink";
import { usePTAppointmentActions } from "@/hooks/pt/usePTSchedule";
import { calendarDay, calendarMoveTime, calendarOffset } from "@/lib/ptCalendarMove";
import { isHardConflict, slotProblems } from "@/lib/ptAvailability";
import { PTConfirmDialog } from "@/components/admin/pt/PTUI";
import { PTMovePreferenceControl } from "@/components/admin/pt/PTMovePreferenceControl";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const START_HOUR = 6;
const END_HOUR = 21;
const PX_PER_MIN = 1.5;
const HOURS = Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, i) => START_HOUR + i);

type View = "day" | "week" | "trainer" | "location";

export default function PTSchedule() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [view, setView] = useState<View>("day");
  const [linkParams] = useSearchParams();
  const [date, setDate] = useState(() => fmtDate(dayFrom(linkParams.get("date")) ?? new Date(), "yyyy-MM-dd"));
  const [trainer, setTrainer] = useState("all");
  const [locationFilter, setLocationFilter] = useState("all");
  const [sessionTypeFilter, setSessionTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [bookOpen, setBookOpen] = useState(false);
  const [presetDate, setPresetDate] = useState<string | undefined>();
  const [selected, setSelected] = useState<PTScheduleAppointment | null>(null);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const actions = usePTAppointmentActions();
  const [dragging, setDragging] = useState<string | null>(null);
  const [moveConflict, setMoveConflict] = useState<{ payload: any; hard: boolean; summary: string } | null>(null);
  const [moveReason, setMoveReason] = useState("");
  async function moveAppointment(payload: any) {
    try {
      const result = await actions.reschedule.mutateAsync(payload);
      if (!result?.success) setMoveConflict({ payload, hard: !!(result as any)?.hard || isHardConflict(result?.conflict),
        summary: slotProblems(result?.conflict).join(" ") || "That time is not available." });
      else setMoveConflict(null);
    } catch { /* The mutation displays the exact server refusal; don't move the card. */ }
  }

  const anchor = parseISO(date);
  const weekMode = view === "week";
  const rangeStart = weekMode ? startOfWeek(anchor, { weekStartsOn: 1 }) : anchor;
  const days = weekMode ? Array.from({ length: 7 }, (_, i) => addDays(rangeStart, i)) : [rangeStart];
  const fromIso = fromZonedTime(`${fmtDate(days[0], "yyyy-MM-dd")}T00:00:00`, "America/Detroit").toISOString();
  const toIso = fromZonedTime(`${fmtDate(days[days.length - 1], "yyyy-MM-dd")}T23:59:59`, "America/Detroit").toISOString();

  const { data: rows = [], isLoading } = usePTScheduleAppointments({
    fromIso, toIso, trainerId: trainer, locationId: locationFilter,
    sessionTypeId: sessionTypeFilter, status: statusFilter,
  });
  // A link to one session opens it once; closing it must not open it again.
  const toOpen = useRef(linkParams.get("open"));
  useEffect(() => {
    const hit = toOpen.current && rows.find((a) => a.id === toOpen.current);
    if (hit) { toOpen.current = null; setSelected(hit); }
  }, [rows]);
  const { data: holdRows = [] } = usePTRequestHolds(fromIso, toIso);
  const holds = useMemo(() => holdRows.filter((h) =>
    (trainer === "all" || h.trainer_id === trainer) && (sessionTypeFilter === "all" || h.session_type_id === sessionTypeFilter)
    && (statusFilter === "all") && (locationFilter === "all")), [holdRows, trainer, sessionTypeFilter, statusFilter, locationFilter]);
  // People waiting per trainer hour: one plain label per hour + one slot card (first request holds the hour).
  const { data: waiters = [] } = usePTWaitlistEntries(fromIso.slice(0, 10), toIso.slice(0, 10));
  const [wlOpen, setWlOpen] = useState<string | null>(null);
  const { data: people = {} } = usePTPeople(rows.map((a) => a.user_id));
  const { data: trainers = [] } = usePTTrainers();
  const trainerMap = usePTTrainerMap();
  const { locations, sessionTypes, locationMap, sessionTypeMap } = usePTLookupMaps();
  const wlSlots = useMemo(() => buildWaitlistSlots(
    holdRows,
    rows.map((a) => ({ ...a, client_name: people[a.user_id]?.name ?? null })),
    waiters.filter((w) => trainer === "all" || w.trainer_id === trainer),
  ), [holdRows, rows, people, waiters, trainer]);
  const openSlot = wlSlots.find((s) => s.key === wlOpen) ?? null;

  const appts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((a) => {
      const p = people[a.user_id];
      return (p?.name ?? "").toLowerCase().includes(q) || (p?.email ?? "").toLowerCase().includes(q);
    });
  }, [rows, search, people]);

  const activeCount = appts.filter((a) => !["cancelled", "no_show"].includes(ptLifecycle(a))).length;

  /** Columns depend on view: days, trainers, or locations. */
  const columns = useMemo(() => {
    if (view === "trainer") {
      const ids = trainer === "all" ? trainers.map((t) => t.id) : [trainer];
      const cols = ids.map((id) => ({
        key: id,
        title: trainerMap[id] ?? "Trainer",
        subtitle: "",
        match: (a: PTScheduleAppointment) => a.instructor_id === id,
        matchReq: (r: PTRequestHold) => r.trainer_id === id,
      }));
      cols.push({
        key: "unassigned", title: "Unassigned", subtitle: "",
        match: (a: PTScheduleAppointment) => !a.instructor_id,
        matchReq: (r: PTRequestHold) => !r.trainer_id,
      });
      return cols;
    }
    if (view === "location") {
      const list = locationFilter === "all" ? locations : locations.filter((l) => l.id === locationFilter);
      const cols = list.map((l) => ({
        key: l.id,
        title: l.name,
        subtitle: l.code ?? "",
        match: (a: PTScheduleAppointment) => a.location_id === l.id,
        matchReq: (_r: PTRequestHold): boolean => false,
      }));
      cols.push({
        key: "nolocation", title: "No location", subtitle: "",
        match: (a: PTScheduleAppointment) => !a.location_id,
        matchReq: (_r: PTRequestHold): boolean => true,
      });
      return cols;
    }
    return days.map((d) => {
      const key = fmtDate(d, "yyyy-MM-dd");
      return {
        key,
        title: fmtDate(d, "EEE"),
        subtitle: fmtDate(d, "MMM d"),
        match: (a: PTScheduleAppointment) => calendarDay(a.starts_at) === key,
        matchReq: (r: PTRequestHold) => calendarDay(r.starts_at) === key,
      };
    });
  }, [view, days, trainers, trainerMap, trainer, locations, locationFilter]);

  function offsetFor(iso: string) {
    return calendarOffset(iso);
  }

  /**
   * Side-by-side layout for overlapping sessions (semi-private groups book one
   * appointment per attendee in the same slot — they must all stay visible).
   */
  function layoutColumn(list: PTScheduleAppointment[]) {
    const sorted = [...list].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
    const lanes: Record<string, { lane: number; lanes: number }> = {};
    let cluster: PTScheduleAppointment[] = [];
    let clusterEnd = 0;
    const flush = () => {
      const laneEnds: number[] = [];
      cluster.forEach((a) => {
        const start = new Date(a.starts_at).getTime();
        const end = new Date(a.ends_at ?? a.starts_at).getTime() || start + a.duration_minutes * 60000;
        let lane = laneEnds.findIndex((e) => e <= start);
        if (lane === -1) { lane = laneEnds.length; laneEnds.push(end); } else { laneEnds[lane] = end; }
        lanes[a.id] = { lane, lanes: 0 };
      });
      cluster.forEach((a) => { lanes[a.id].lanes = laneEnds.length; });
      cluster = [];
    };
    sorted.forEach((a) => {
      const start = new Date(a.starts_at).getTime();
      const end = new Date(a.ends_at ?? a.starts_at).getTime() || start + a.duration_minutes * 60000;
      if (cluster.length && start >= clusterEnd) flush();
      cluster.push(a);
      clusterEnd = cluster.length === 1 ? end : Math.max(clusterEnd, end);
    });
    if (cluster.length) flush();
    return lanes;
  }



  function step(dir: number) {
    setDate(fmtDate(addDays(anchor, weekMode ? dir * 7 : dir), "yyyy-MM-dd"));
  }

  return (
    <PTShell>
      <PTPageHeader
        eyebrow="Personal Training"
        title="Schedule"
        subtitle="Drag a scheduled appointment to move it. Use Trainer view to move between trainers; click a card for details."
        actions={<>
          <button className={ptButtonClass("outline")} onClick={() => navigate("/admin/personal-training/trainers")}>Edit trainer hours</button>
          <button className={`${ptButtonClass("outline")} md:hidden`} onClick={() => navigate("/admin/pt/m/requests")}>Phone view</button>
          <button className={ptButtonClass()} onClick={() => { setPresetDate(date); setBookOpen(true); }}>
            <Plus className="h-4 w-4" /> Book session
          </button>
        </>}
      />

      <div className="flex flex-wrap items-center gap-2 mb-4">
        <button className={ptButtonClass("outline")} onClick={() => step(-1)} aria-label="Previous day"><ChevronLeft className="h-4 w-4" /></button>
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-40 h-9 bg-white border-pt-line" />
        <button className={ptButtonClass("outline")} onClick={() => step(1)} aria-label="Next day"><ChevronRight className="h-4 w-4" /></button>
        <button className={ptButtonClass("outline")} onClick={() => setDate(fmtDate(new Date(), "yyyy-MM-dd"))}>Today</button>

        <div className="flex rounded-lg border border-pt-line overflow-hidden ml-1">
          {(["day", "week", "trainer", "location"] as View[]).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`px-3 py-2 text-[13px] capitalize ${view === v ? "bg-pt-noir text-pt-cream" : "bg-white text-pt-muted hover:text-pt-ink"}`}
            >
              {v}
            </button>
          ))}
        </div>

        <Select value={trainer} onValueChange={setTrainer}>
          <SelectTrigger className="w-40 h-9 bg-white border-pt-line"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All trainers</SelectItem>
            {trainers.map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
          </SelectContent>
        </Select>

        <Select value={locationFilter} onValueChange={setLocationFilter}>
          <SelectTrigger className="w-40 h-9 bg-white border-pt-line"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All locations</SelectItem>
            {locations.map((l) => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
          </SelectContent>
        </Select>

        <Select value={sessionTypeFilter} onValueChange={setSessionTypeFilter}>
          <SelectTrigger className="w-44 h-9 bg-white border-pt-line"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All session types</SelectItem>
            {sessionTypes.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
          </SelectContent>
        </Select>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40 h-9 bg-white border-pt-line"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {Object.entries(PT_LIFECYCLE_LABEL).map(([k, label]) => (
              <SelectItem key={k} value={k}>{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-pt-muted" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search client"
            className="h-9 w-48 pl-8 bg-white border-pt-line"
          />
        </div>

        <span className="ml-auto text-xs text-pt-muted">{activeCount} active sessions</span>
      </div>

      <div className="mb-4"><PTNeedsCheckout onOpen={setSelected} /></div>
      <div className="mb-4"><PTMovePreferenceControl /></div>

      {(holds.length > 0 || wlSlots.some((s) => s.waiting.length > 0)) && (
        <div className="pt-card mb-4 p-3" data-testid="pt-waiting-on-you">
          <p className="text-[11px] uppercase tracking-widest text-pt-muted mb-2">Waiting on you</p>
          <div className="flex flex-wrap gap-2">
            {holds.map((h) => (
              <button key={h.id} onClick={() => setSelectedRequestId(h.id)}
                className="rounded-lg border border-dashed border-pt-gold bg-pt-gold/10 px-3 py-2 text-left text-xs hover:bg-pt-gold/20">
                <span className="block font-semibold text-pt-ink">{h.client_name ?? "Client"} · Request</span>
                <span className="text-pt-muted">{fmtDate(new Date(h.starts_at), "EEE MMM d, h:mm a")}{h.trainer_id && trainerMap[h.trainer_id] ? ` · ${trainerMap[h.trainer_id]}` : ""} · Tap to approve</span>
              </button>
            ))}
            {wlSlots.filter((s) => s.waiting.length > 0).map((s) => (
              <button key={`w-${s.key}`} onClick={() => setWlOpen(s.key)}
                className="rounded-lg border border-pt-line bg-white px-3 py-2 text-left text-xs hover:bg-pt-beige/40">
                <span className="block font-semibold text-pt-ink">{s.waiting.length} waiting: {s.waiting.map((w) => w.client_name ?? "Client").join(", ")}</span>
                <span className="text-pt-muted">{fmtDate(new Date(s.starts_at), "EEE MMM d, h:mm a")}{trainerMap[s.trainer_id] ? ` · ${trainerMap[s.trainer_id]}` : ""}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <PTCard className="p-0 overflow-hidden">
        <div className="overflow-x-auto pt-scroll">
          <div className="min-w-[760px] flex">
            <div className="w-16 shrink-0 border-r border-pt-line/70 bg-pt-beige/20">
              <div className="h-12 border-b border-pt-line/70" />
              {HOURS.map((h) => (
                <div key={h} style={{ height: 60 * PX_PER_MIN }} className="relative">
                  <span className="absolute -top-2 right-2 text-[10px] uppercase tracking-widest text-pt-muted">
                    {fmtDate(new Date(2020, 0, 1, h), "h a")}
                  </span>
                </div>
              ))}
            </div>

            {columns.map((col) => {
              const colAppts = appts.filter(col.match);
              const colHolds = holds.filter(col.matchReq);
              const holdAsAppt = colHolds.map((h) => ({
                id: `req-${h.id}`, starts_at: h.starts_at, duration_minutes: h.duration_minutes,
                ends_at: new Date(new Date(h.starts_at).getTime() + h.duration_minutes * 60000).toISOString(),
              })) as unknown as PTScheduleAppointment[];
              const laneMap = layoutColumn([...colAppts, ...holdAsAppt]);

              const bookDate = view === "week" ? col.key : date;
              return (
                <div key={col.key} className="flex-1 min-w-[210px] border-r border-pt-line/40 last:border-r-0">
                  <div className="h-12 border-b border-pt-line/70 px-3 flex items-center justify-between bg-white">
                    <div className="min-w-0">
                      <div className="pt-eyebrow truncate">{col.title}</div>
                      {col.subtitle && <div className="text-[11px] text-pt-muted truncate">{col.subtitle}</div>}
                    </div>
                    <span className="text-[11px] text-pt-muted shrink-0">
                      {colAppts.filter((a) => !["cancelled", "no_show"].includes(ptLifecycle(a))).length}
                    </span>
                  </div>

                  <div className="relative" data-testid={`pt-move-column-${col.key}`}
                    onDragOver={(e) => { if (dragging && !actions.reschedule.isPending) e.preventDefault(); }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const id = e.dataTransfer.getData("text/pt-appointment") || dragging;
                      const appointment = appts.find((a) => a.id === id);
                      setDragging(null);
                      if (!appointment || appointment.status !== "scheduled" || actions.reschedule.isPending) return;
                      const startsAt = calendarMoveTime(bookDate, e.clientY - e.currentTarget.getBoundingClientRect().top);
                      const payload: any = { id: appointment.id, startsAt };
                      if (view === "trainer") {
                        if (col.key === "unassigned") payload.clearInstructor = true;
                        else payload.instructorId = col.key;
                      }
                      if (view === "location" && col.key !== "nolocation") payload.locationId = col.key;
                      void moveAppointment(payload);
                    }}
                    style={{ height: (END_HOUR - START_HOUR + 1) * 60 * PX_PER_MIN }}>
                    {HOURS.map((h) => (
                      <button
                        key={h}
                        onClick={() => { setPresetDate(bookDate); setBookOpen(true); }}
                        className="absolute left-0 right-0 border-b border-pt-line/30 hover:bg-pt-beige/30"
                        style={{ top: (h - START_HOUR) * 60 * PX_PER_MIN, height: 60 * PX_PER_MIN }}
                        aria-label={`Book ${bookDate} at ${h}:00`}
                      />
                    ))}

                    {colAppts.map((a) => {
                      const p = people[a.user_id];
                      const life = ptLifecycle(a);
                      const style = PT_LIFECYCLE_STYLE[life];
                      const loc = a.location_id ? locationMap[a.location_id] : undefined;
                      const st = a.session_type_id ? sessionTypeMap[a.session_type_id] : undefined;
                      const tall = a.duration_minutes >= 45;
                      const slot = laneMap[a.id] ?? { lane: 0, lanes: 1 };
                      const widthPct = 100 / Math.max(slot.lanes, 1);
                      return (
                        <button
                          key={a.id}
                          data-testid={`pt-move-card-${a.id}`}
                          draggable={a.status === "scheduled" && !a.is_waitlist && !actions.reschedule.isPending}
                          onDragStart={(e) => { e.dataTransfer.setData("text/pt-appointment", a.id); e.dataTransfer.effectAllowed = "move"; setDragging(a.id); }}
                          onDragEnd={() => setDragging(null)}
                          onClick={() => { if (!dragging) setSelected(a); }}
                          className={`absolute rounded-lg pl-2.5 pr-2 py-1.5 text-left overflow-hidden border shadow-sm transition hover:shadow-md hover:z-10 ${style.card}`}
                          style={{
                            top: offsetFor(a.starts_at),
                            height: Math.max(a.duration_minutes * PX_PER_MIN - 4, 36),
                            left: `calc(${slot.lane * widthPct}% + 4px)`,
                            width: `calc(${widthPct}% - 8px)`,
                          }}
                        >

                          <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-lg ${style.bar}`} />
                          <div className="flex items-start justify-between gap-1">
                            <span className="text-[12px] font-medium truncate">{p?.name ?? "Client"}</span>
                            <span className="text-[10px] text-pt-muted shrink-0">
                              {formatInTimeZone(a.starts_at, "America/Detroit", "h:mm")}
                            </span>
                          </div>
                          <div className="text-[10px] text-pt-muted truncate">
                            {st?.name ?? PT_FORMAT_LABEL[a.format]}
                            {a.instructor_id ? ` · ${trainerMap[a.instructor_id] ?? ""}` : " · Unassigned"}
                          </div>
                          {tall && (
                            <div className="flex flex-wrap items-center gap-1 mt-1">
                              <PTBadge tone={style.badge}>{PT_LIFECYCLE_LABEL[life]}</PTBadge>
                              {loc && <PTBadge><MapPin className="h-3 w-3" />{loc.name}</PTBadge>}
                              {a.payment_status === "unpaid" && (
                                <span className="text-[10px] text-pt-red">{formatCents(a.amount_due_cents ?? 0)}</span>
                              )}
                            </div>
                          )}
                        </button>
                      );
                    })}

                    {wlSlots.filter((w) => col.matchReq({ trainer_id: w.trainer_id, starts_at: w.starts_at } as unknown as PTRequestHold)).map((w) => {
                      const t = new Date(w.starts_at);
                      const top = ((t.getHours() - START_HOUR) * 60 + t.getMinutes()) * PX_PER_MIN;
                      return (
                        <button key={`wl-${w.key}`} onClick={() => setWlOpen(w.key)} data-testid="pt-schedule-waitlist-tag"
                          title="Tap to see who holds this hour and who is waiting"
                          className={`absolute left-1 right-1 z-20 rounded-md border px-2 py-0.5 text-left text-[10px] font-semibold shadow-sm ${w.state === "opened" ? "bg-pt-gold text-pt-ink border-pt-gold" : "bg-white/95 text-pt-ink border-pt-line"}`}
                          style={{ top: top + 60 * PX_PER_MIN - 20 }}>
                          {w.label}
                        </button>
                      );
                    })}
                    {colHolds.map((h) => {
                      const slot = laneMap[`req-${h.id}`] ?? { lane: 0, lanes: 1 };
                      const widthPct = 100 / Math.max(slot.lanes, 1);
                      const style = PT_LIFECYCLE_STYLE.tentative;
                      return (
                        <button
                          key={`req-${h.id}`}
                          onClick={() => setSelectedRequestId(h.id)}
                          title="Client request — not booked yet. Tap to review and confirm."
                          className={`absolute rounded-lg pl-2.5 pr-2 py-1.5 text-left overflow-hidden border shadow-sm transition hover:shadow-md hover:z-10 ${style.card}`}
                          style={{
                            top: offsetFor(h.starts_at),
                            height: Math.max(h.duration_minutes * PX_PER_MIN - 4, 36),
                            left: `calc(${slot.lane * widthPct}% + 4px)`,
                            width: `calc(${widthPct}% - 8px)`,
                          }}
                        >
                          <span className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-lg ${style.bar}`} />
                          <div className="flex items-start justify-between gap-1">
                            <span className="text-[12px] font-medium truncate">{h.client_name ?? "Client"}</span>
                            <span className="text-[10px] text-pt-muted shrink-0">{fmtDate(parseISO(h.starts_at), "h:mm")}</span>
                          </div>
                          <div className="text-[10px] text-pt-muted truncate">
                            {h.session_name ?? "Session"}{h.trainer_id ? ` · ${trainerMap[h.trainer_id] ?? ""}` : " · Any trainer"}
                          </div>
                          <div className="mt-1"><PTBadge tone={style.badge}>{h.request_status === "alternate_offered" ? "Time offered" : "Requested"}</PTBadge></div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {!isLoading && appts.length === 0 && (
          <div className="p-6"><PTEmpty>No sessions match these filters.</PTEmpty></div>
        )}
      </PTCard>

      <PTAppointmentDrawer
        appointment={selected}
        open={!!selected}
        onOpenChange={(v) => !v && setSelected(null)}
      />
      <PTConfirmDialog open={!!moveConflict} onOpenChange={(open) => { if (!open) { setMoveConflict(null); setMoveReason(""); } }}
        title={moveConflict?.hard ? "Booking clash" : "Outside trainer availability"}
        description={`${moveConflict?.summary ?? ""} ${moveConflict?.hard ? "Choose another time or trainer. This cannot be overridden." : "An admin or manager can approve this move with a reason."}`}
        confirmLabel={moveConflict?.hard ? "OK" : "Override and move"}
        onConfirm={async () => {
          if (!moveConflict || moveConflict.hard) { setMoveConflict(null); return; }
          if (!moveReason.trim()) { toast.error("Add a reason for the override"); return; }
          await moveAppointment({ ...moveConflict.payload, force: true, overrideReason: moveReason.trim() });
        }}>
        {!moveConflict?.hard && <><Textarea aria-label="Move override reason" value={moveReason} onChange={(e) => setMoveReason(e.target.value)} placeholder="Reason for override (required)" /><PTMovePreferenceControl /></>}
      </PTConfirmDialog>

      <BookPTSessionDialog
        open={bookOpen}
        onOpenChange={setBookOpen}
        presetDate={presetDate}
        onBooked={() => qc.invalidateQueries({ queryKey: ["pt-appointments"] })}
      />
      <Sheet open={!!openSlot} onOpenChange={(o) => !o && setWlOpen(null)}>
        <SheetContent side="right" overlayClassName="bg-black/15" className="w-full sm:max-w-md overflow-y-auto">
          <SheetHeader><SheetTitle>This hour</SheetTitle></SheetHeader>
          <div className="mt-4">{openSlot && <PTSlotCard slot={openSlot} trainerName={trainerMap[openSlot.trainer_id]}
            onOpenRequest={(id) => { setWlOpen(null); setSelectedRequestId(id); }} />}</div>
        </SheetContent>
      </Sheet>

      <Sheet open={!!selectedRequestId} onOpenChange={(o) => !o && setSelectedRequestId(null)}>
        <SheetContent side="right" overlayClassName="bg-black/15" className="w-full sm:max-w-lg overflow-y-auto">
          <SheetHeader><SheetTitle>Client request</SheetTitle></SheetHeader>
          <div className="mt-4">{selectedRequestId && <PTRequestPanel requestId={selectedRequestId} />}</div>
        </SheetContent>
      </Sheet>
    </PTShell>
  );
}
