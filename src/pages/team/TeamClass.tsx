import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { clubTime, clubToday } from "@/lib/teamSchedule";
import { Button } from "@/components/ui/button";
import { serif, TeamShell } from "./TeamShell";

interface Person { booking_id: string; name: string; status: "confirmed" | "completed" | "no_show" | "held" }

export default function TeamClass() {
  return <TeamShell>{() => <Roster />}</TeamShell>;
}

/** Who is coming to one of my classes. Names only; attendance saves through the shared checked function. */
function Roster() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const qc = useQueryClient();
  const session = useQuery({
    queryKey: ["team-class", sessionId],
    queryFn: async () => {
      const { data, error } = await supabase.from("class_sessions")
        .select("session_date, start_time, end_time, room, is_cancelled, max_capacity, class_types(name)").eq("id", sessionId!).maybeSingle();
      if (error) throw error;
      return data as any;
    },
  });
  const people = useQuery({
    queryKey: ["team-roster", sessionId],
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("get_my_class_roster", { _session_id: sessionId });
      if (error) throw error;
      return (data ?? []) as Person[];
    },
  });
  const mark = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "checked_in" | "no_show" | "registered" }) => {
      const { data, error } = await (supabase as any).rpc("staff_set_class_booking_attendance", { _booking_id: id, _status: status });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || "That could not be saved.");
    },
    onError: (e) => toast.error((e as Error).message),
    onSettled: () => qc.invalidateQueries({ queryKey: ["team-roster", sessionId] }),
  });

  if (session.isLoading || people.isLoading) return <Loader2 className="mx-auto my-16 h-6 w-6 animate-spin" aria-label="Loading" />;
  const s = session.data;
  const back = <Link to="/team" className="mb-4 inline-flex min-h-[44px] items-center text-sm"><ArrowLeft className="mr-2 h-4 w-4" />My schedule</Link>;
  if (session.isError || people.isError || !s) {
    return <>{back}<p className="mb-4">This class could not be loaded.</p><Button onClick={() => { session.refetch(); people.refetch(); }}>Try again</Button></>;
  }
  const list = people.data ?? [];
  // Attendance opens on the day of the class.
  const canMark = !s.is_cancelled && s.session_date <= clubToday();
  return (
    <>
      {back}
      <h1 style={serif} className="text-3xl">{s.class_types?.name ?? "Class"}</h1>
      <p className="mb-6 text-sm text-gray-600">
        {format(parseISO(s.session_date), "EEEE, MMMM d")}, {clubTime(s.start_time)}{s.room ? `, ${s.room}` : ""}. {list.length} of {s.max_capacity} booked.
      </p>
      {s.is_cancelled && <p className="mb-4 font-medium text-red-700">This class is cancelled.</p>}
      {list.length === 0 ? <p className="text-sm text-gray-600">Nobody is booked into this class yet, or it is not one of yours.</p> : (
        <ul className="divide-y divide-[#E5E2DD] rounded-lg border border-[#E5E2DD] bg-white">
          {list.map((p) => (
            <li key={p.booking_id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
              <div>
                <p className="font-medium">{p.name}</p>
                {p.status !== "confirmed" && <p className="text-gray-600">{{ completed: "Checked in", no_show: "No-show", held: "Held seat" }[p.status]}</p>}
              </div>
              {canMark && p.status !== "held" && (
                <div className="flex gap-2">
                  {p.status === "confirmed" ? (
                    <>
                      <Button className="h-11" disabled={mark.isPending} onClick={() => mark.mutate({ id: p.booking_id, status: "checked_in" })}>Check in</Button>
                      <Button className="h-11" variant="outline" disabled={mark.isPending} onClick={() => mark.mutate({ id: p.booking_id, status: "no_show" })}>No-show</Button>
                    </>
                  ) : <Button className="h-11" variant="ghost" disabled={mark.isPending} onClick={() => mark.mutate({ id: p.booking_id, status: "registered" })}>Undo</Button>}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
