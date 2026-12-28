// Holiday / special club hours. Each day disappears once it has ended in
// Michigan (America/Detroit) time. Add future holidays to this list.
import { SPECIAL_HOURS } from "../../supabase/functions/_shared/supportHours";
export { SPECIAL_HOURS };
export type SpecialHoursDay = { date: string; label: string; name: string; hours: string };

/** Today's date in Detroit as YYYY-MM-DD. */
export function detroitToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Detroit", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Special-hours days that are today or later (Detroit time). */
export function upcomingSpecialHours(now: Date = new Date(), list: SpecialHoursDay[] = SPECIAL_HOURS): SpecialHoursDay[] {
  const today = detroitToday(now);
  return list.filter((d) => d.date >= today);
}
