// Holiday / special club hours. Each day disappears once it has ended in
// Michigan (America/Detroit) time. Add future holidays to this list.
export type SpecialHoursDay = { date: string; label: string; name: string; hours: string };

export const SPECIAL_HOURS: SpecialHoursDay[] = [
  { date: "2026-12-24", label: "Dec 24", name: "Christmas Eve", hours: "9:00 AM – 1:00 PM" },
  { date: "2026-12-25", label: "Dec 25", name: "Christmas", hours: "Closed" },
  { date: "2026-12-31", label: "Dec 31", name: "New Year's Eve", hours: "8:00 AM – 4:00 PM" },
  { date: "2027-01-01", label: "Jan 1", name: "New Year's Day", hours: "9:00 AM – 7:00 PM" },
];

/** Today's date in Detroit as YYYY-MM-DD. */
export function detroitToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Detroit", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Special-hours days that are today or later (Detroit time). */
export function upcomingSpecialHours(now: Date = new Date(), list: SpecialHoursDay[] = SPECIAL_HOURS): SpecialHoursDay[] {
  const today = detroitToday(now);
  return list.filter((d) => d.date >= today);
}
