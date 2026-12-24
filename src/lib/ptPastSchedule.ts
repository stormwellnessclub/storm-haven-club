/** Rules for what counts as "past" on the staff PT schedule screens. Dates are Michigan (America/Detroit) calendar days. */
export const detroitDay = (now: Date = new Date()) => now.toLocaleDateString("en-CA", { timeZone: "America/Detroit" });

/** Weekly hours have ended once their last day is before today. Ongoing hours (no end date) never end. */
export const hoursEnded = (h: { effective_end: string | null }, today: string) => !!h.effective_end && h.effective_end < today;

/** Time off or an extra window has passed once its last day is before today. */
export const exceptionPassed = (o: { date: string; end_date: string | null }, today: string) => (o.end_date ?? o.date) < today;

/** A waitlist request is past once the day it asked for is before today. "Any date" requests are never past. */
export const waitlistPast = (w: { preferred_date: string | null }, today: string) => !!w.preferred_date && w.preferred_date < today;

/** Splits a list into what still applies and what is past, keeping order. */
export function splitPast<T>(rows: T[], isPast: (row: T) => boolean): { current: T[]; past: T[] } {
  const current: T[] = [], past: T[] = [];
  for (const r of rows) (isPast(r) ? past : current).push(r);
  return { current, past };
}
