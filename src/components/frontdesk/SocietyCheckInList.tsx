import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { formatInTimeZone } from "date-fns-tz";
import { CheckCircle2, Undo2, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { SocietyRsvpList } from "@/components/events/SocietyRsvpList";
import { Button } from "@/components/ui/button";
import type { AttendanceRow } from "@/lib/societyRoundAttendance";

export function SocietyCheckInList({ eventId, rows }: { eventId: string; rows: AttendanceRow[] }) {
  const qc = useQueryClient();
  const key = ["society-event-check-ins", eventId];
  const { data: arrivals = [], isLoading, error } = useQuery({
    queryKey: key,
    queryFn: async () => {
      const result = await supabase.from("society_event_check_ins").select("person_key, checked_in_at").eq("event_id", eventId);
      if (result.error) throw result.error;
      return result.data;
    },
    refetchInterval: 30_000,
  });
  const mutation = useMutation({
    mutationFn: async ({ personKey, checkedIn }: { personKey: string; checkedIn: boolean }) => {
      const result = await supabase.rpc("frontdesk_society_check_in", { p_event_id: eventId, p_person_key: personKey, p_checked_in: checkedIn });
      if (result.error) throw result.error;
      const response = result.data as { success: boolean; error?: string };
      if (!response.success) throw new Error(response.error || "Check-in failed");
    },
    onSuccess: async (_, vars) => {
      await qc.invalidateQueries({ queryKey: key });
      toast.success(vars.checkedIn ? "Checked in" : "Check-in undone");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const times = new Map(arrivals.map((r) => [r.person_key, r.checked_in_at]));
  const checkedIn = rows.filter((r) => times.get(r.key)).length;
  return <div className="space-y-3">
    <p className="text-sm font-medium">{checkedIn} checked in · {rows.filter((r) => r.status === "yes").length} going</p>
    {error && <p className="text-sm text-destructive">Could not load check-ins: {error.message}</p>}
    <SocietyRsvpList rows={rows} showLink={false} renderAction={(row) => {
      const time = times.get(row.key);
      return <div className="flex flex-wrap items-center gap-2">
        {time && <span className="inline-flex items-center gap-1 text-sm text-primary"><CheckCircle2 className="h-4 w-4" />{formatInTimeZone(time, "America/Detroit", "h:mm a")}</span>}
        <Button size="sm" variant={time ? "outline" : "default"} disabled={isLoading || !!error || mutation.isPending}
          aria-label={`${time ? "Undo check-in for" : "Check in"} ${row.name}`}
          onClick={() => mutation.mutate({ personKey: row.key, checkedIn: !time })}>
          {time ? <Undo2 className="mr-2 h-4 w-4" /> : <UserCheck className="mr-2 h-4 w-4" />}{time ? "Undo" : "Check in"}
        </Button>
      </div>;
    }} />
  </div>;
}