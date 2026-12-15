import { useEffect, useState } from "react";
import { upcomingSpecialHours, type SpecialHoursDay } from "@/lib/specialHours";

/** Upcoming special hours; computed after load so pre-built pages never show past days. */
export function useUpcomingSpecialHours(): SpecialHoursDay[] {
  const [days, setDays] = useState<SpecialHoursDay[]>([]);
  useEffect(() => {
    const tick = () => setDays(upcomingSpecialHours());
    tick();
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, []);
  return days;
}
