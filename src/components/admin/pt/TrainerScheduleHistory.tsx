import { ReactNode, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronDown, RotateCcw } from "lucide-react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export type ScheduleTable = "pt_trainer_availability" | "pt_trainer_overrides";
export interface RemovedScheduleRow<T> { historyId: string; removedAt: string; removedBy: string | null; row: T }

const historyKey = (trainerId: string, table: ScheduleTable) => ["pt-schedule-history", trainerId, table];

/** Hours or time off staff removed from a trainer's schedule and have not restored, newest first. */
export function useRemovedSchedule<T>(trainerId: string, table: ScheduleTable) {
  return useQuery({
    queryKey: historyKey(trainerId, table),
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("pt_trainer_schedule_history")
        .select("id, row_data, changed_at, changed_by_name")
        .eq("instructor_id", trainerId).eq("source_table", table).eq("action", "delete").is("restored_at", null)
        .order("changed_at", { ascending: false }).limit(100);
      if (error) throw error;
      return ((data ?? []) as any[]).map((h): RemovedScheduleRow<T> => ({
        historyId: h.id, removedAt: h.changed_at, removedBy: h.changed_by_name, row: h.row_data as T,
      }));
    },
  });
}

/**
 * Confirm, remove, then offer Undo for several seconds. Restore always goes through the staff-only database function.
 * Undo is shown inside the panel (UndoBar), not in a toast: the trainer panel is modal, so a toast button can't be tapped.
 */
export function useScheduleRemoval(trainerId: string, table: ScheduleTable) {
  const qc = useQueryClient();
  const [justRemoved, setJustRemoved] = useState<{ historyId: string; description: string } | null>(null);
  useEffect(() => {
    if (!justRemoved) return;
    const t = setTimeout(() => setJustRemoved(null), 15000);
    return () => clearTimeout(t);
  }, [justRemoved]);
  const refresh = () => qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith("pt-") });

  async function restore(historyId: string) {
    const { error } = await (supabase as any).rpc("pt_restore_trainer_schedule_row", { p_history_id: historyId });
    if (error) { toast.error(error.message); return false; }
    toast.success("Put back on the schedule");
    setJustRemoved((j) => (j?.historyId === historyId ? null : j));
    refresh();
    return true;
  }

  async function remove(rowId: string, description: string) {
    if (!window.confirm(`Remove ${description}?\n\nYou can undo this right after, or restore it later from Previous.`)) return;
    const { data, error } = await (supabase as any).from(table).delete().eq("id", rowId).eq("instructor_id", trainerId).select("id");
    if (error) return toast.error(error.message);
    if (!data?.length) return toast.error("Nothing was removed. Refresh and try again.");
    refresh();
    const { data: h } = await (supabase as any).from("pt_trainer_schedule_history")
      .select("id").eq("row_id", rowId).eq("action", "delete").is("restored_at", null)
      .order("changed_at", { ascending: false }).limit(1).maybeSingle();
    if (h?.id) setJustRemoved({ historyId: h.id, description });
    else toast(`Removed ${description}`);
  }
  return { remove, restore, justRemoved };
}

export const removedLine = (r: { removedAt: string; removedBy: string | null }) =>
  `Removed ${format(new Date(r.removedAt), "MMM d, h:mm a")}${r.removedBy ? ` by ${r.removedBy}` : ""}`;

export function UndoBar({ removed, onUndo }: { removed: { historyId: string; description: string } | null; onUndo: (historyId: string) => void }) {
  if (!removed) return null;
  return (
    <div role="status" className="flex items-center gap-2 rounded-md border border-accent bg-accent/10 px-3 py-2 text-sm">
      <span className="flex-1 min-w-0">Removed {removed.description}</span>
      <Button size="sm" onClick={() => onUndo(removed.historyId)}><RotateCcw className="h-3 w-3 mr-1" />Undo</Button>
    </div>
  );
}

/** Closed-by-default list of past and removed entries. */
export function PreviousSection({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  if (count === 0) return null;
  return (
    <details className="border rounded-md group">
      <summary className="px-3 py-2 text-sm font-medium cursor-pointer list-none flex items-center gap-2 [&::-webkit-details-marker]:hidden">
        <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
        {title} <span className="text-muted-foreground font-normal">({count})</span>
      </summary>
      <div className="divide-y border-t">{children}</div>
    </details>
  );
}

export function PreviousRow({ primary, secondary, onAddAgain, onRestore }: {
  primary: ReactNode; secondary?: ReactNode; onAddAgain: () => void; onRestore?: () => void;
}) {
  return (
    <div className="px-3 py-2 flex flex-wrap items-center justify-end gap-2 text-sm">
      <div className="flex-1 min-w-[180px]">
        <div>{primary}</div>
        {secondary && <div className="text-[11px] text-muted-foreground">{secondary}</div>}
      </div>
      {onRestore && <Button size="sm" variant="outline" onClick={onRestore}><RotateCcw className="h-3 w-3 mr-1" />Restore</Button>}
      <Button size="sm" variant="outline" onClick={onAddAgain}>Add again</Button>
    </div>
  );
}
