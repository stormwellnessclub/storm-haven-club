/** Shared class attendance rules for staff rosters. Instructor pay rules live in the database pay refresh. */

export type AttendanceMark = "checked_in" | "no_show" | "registered";

/** True once the class's end (or start, when no end is saved) has passed in Michigan time. */
export function classHasEnded(
  sessionDate: string | null | undefined,
  startTime: string | null | undefined,
  endTime: string | null | undefined,
  now: Date = new Date(),
): boolean {
  const time = endTime || startTime;
  if (!sessionDate || !time) return false;
  const detroitNow = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Detroit",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
  }).format(now).replace(",", "");
  const classEnd = `${sessionDate} ${time.length === 5 ? `${time}:00` : time.slice(0, 8)}`;
  return detroitNow >= classEnd;
}

type Markable = { isCancelled?: boolean; isAdminHold?: boolean; isCheckedIn?: boolean; isNoShow?: boolean };

/** People still waiting to be marked as checked in or no-show. Holds and cancellations never count. */
export function unmarkedAttendees<T extends Markable>(attendees: T[]): T[] {
  return attendees.filter((a) => !a.isCancelled && !a.isAdminHold && !a.isCheckedIn && !a.isNoShow);
}

/** Occupied seats exclude cancellations and no-shows; active admin holds still reserve a seat. */
export function occupiedClassSeats(attendees: Markable[]): number {
  return attendees.filter((a) => !a.isCancelled && !a.isNoShow).length;
}
