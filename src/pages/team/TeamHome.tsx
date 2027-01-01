import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { addDays, format, parseISO } from "date-fns";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import type { TeamAccess } from "@/hooks/useTeamAccess";
import { clubTime, clubToday, itemDetail, itemLink, type TeamItem } from "@/lib/teamSchedule";
import { Button } from "@/components/ui/button";
import { serif, TeamShell } from "./TeamShell";

export default function TeamHome() {
  return <TeamShell>{(access) => <Week access={access} />}</TeamShell>;
}

function Week({ access }: { access: TeamAccess }) {
  const { user } = useAuth();
  const [start, setStart] = useState(clubToday);
  const days = Array.from({ length: 7 }, (_, i) => format(addDays(parseISO(start), i), "yyyy-MM-dd"));
  const move = (n: number) => setStart(format(addDays(parseISO(start), n), "yyyy-MM-dd"));

  const schedule = useQuery({
    queryKey: ["team-schedule", user?.id, start],
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("get_my_team_schedule", { _from: days[0], _to: days[6] });
      if (error) throw error;
      return (data ?? []) as TeamItem[];
    },
  });

  return (
    <>
      <h1 style={serif} className="mb-4 text-3xl">{access.first_name ? `${access.first_name}'s schedule` : "My schedule"}</h1>
      <div className="mb-6 flex items-center justify-between">
        <Button variant="outline" size="icon" className="h-11 w-11" aria-label="Earlier week" onClick={() => move(-7)}><ChevronLeft className="h-4 w-4" /></Button>
        <button type="button" className="min-h-[44px] px-3 text-sm underline-offset-4 hover:underline" onClick={() => setStart(clubToday())}>
          {format(parseISO(days[0]), "MMM d")} to {format(parseISO(days[6]), "MMM d")}
        </button>
        <Button variant="outline" size="icon" className="h-11 w-11" aria-label="Later week" onClick={() => move(7)}><ChevronRight className="h-4 w-4" /></Button>
      </div>
      {schedule.isLoading ? <Loader2 className="mx-auto my-16 h-6 w-6 animate-spin" aria-label="Loading" />
        : schedule.isError && !schedule.data ? (
          <div className="py-8"><p className="mb-4">This week could not be loaded.</p><Button onClick={() => schedule.refetch()}>Try again</Button></div>
        ) : days.map((day) => {
          const items = (schedule.data ?? []).filter((i) => i.day === day);
          return (
            <section key={day} className="mb-6">
              <h2 style={serif} className="mb-2 text-xl">{day === clubToday() ? "Today" : format(parseISO(day), "EEEE, MMMM d")}</h2>
              {items.length === 0 ? <p className="text-sm text-gray-600">Nothing booked.</p> : (
                <ul className="divide-y divide-[#E5E2DD] rounded-lg border border-[#E5E2DD] bg-white">
                  {items.map((i) => <li key={i.item_id}><Item item={i} to={itemLink(i, access.is_trainer)} /></li>)}
                </ul>
              )}
            </section>
          );
        })}
    </>
  );
}

function Item({ item: i, to }: { item: TeamItem; to: string | null }) {
  const cancelled = i.status === "cancelled";
  const detail = itemDetail(i);
  const body = (
    <>
      <div className="w-20 shrink-0 text-sm"><p className="font-medium">{clubTime(i.start_time)}</p><p className="text-gray-600">{i.minutes} min</p></div>
      <div className="min-w-0 flex-1 text-sm">
        <p className={`font-medium ${cancelled ? "line-through" : ""}`}>{i.client_name ?? i.title}</p>
        {i.client_name && <p>{i.title}</p>}
        {detail && <p className={cancelled ? "font-medium text-red-700" : "text-gray-600"}>{detail}</p>}
        {i.note && <p className="mt-1 break-words">Note: {i.note}</p>}
      </div>
      {to && <ChevronRight className="h-4 w-4 shrink-0 self-center text-gray-500" aria-hidden />}
    </>
  );
  return to ? <Link to={to} className="flex gap-4 p-4 hover:bg-[#F5F2ED]">{body}</Link> : <div className="flex gap-4 p-4">{body}</div>;
}
