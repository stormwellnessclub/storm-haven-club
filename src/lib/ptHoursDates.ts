/** Trainer weekly-hours dates. Dates are plain calendar days (yyyy-MM-dd); 0 = Sunday. */
const day = (iso: string) => new Date(`${iso}T12:00:00Z`);

export function weekdayOfDate(iso: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const d = day(iso);
  return isNaN(d.getTime()) ? null : d.getUTCDay();
}

/** False when a start–end range can never fall on the chosen weekday, so the hours would apply to no day. */
export function datesIncludeWeekday(start: string, end: string, weekday: number): boolean {
  if (!start || !end) return true; // open-ended ranges always reach every weekday
  const first = weekdayOfDate(start);
  if (first === null || weekdayOfDate(end) === null) return true;
  const days = Math.round((day(end).getTime() - day(start).getTime()) / 86400000);
  if (days >= 6) return true;
  return ((weekday - first + 7) % 7) <= days;
}
