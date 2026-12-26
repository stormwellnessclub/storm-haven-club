import { addDays, format, getDay, parse } from "date-fns";
import type { SpaServiceAvailability } from "@/hooks/useSpaManagement";

export interface AvailabilitySlotMatch {
  therapist_id: string | null;
  room_id: string | null;
  start_time: string;
  end_time: string;
}

export interface BookedSlot {
  closure_date?: string; // Only populated by the dedicated closure calendar.
  appointment_time: string; // "HH:mm" or "HH:mm:ss"
  duration_minutes: number;
  cleanup_minutes: number;
  staff_id: string | null;
  room_id: string | null;
}

export interface SpaClosureSlot extends BookedSlot {
  closure_date: string;
}

/** Convert "HH:mm" or "HH:mm:ss" to total minutes since midnight. */
function toMin(t: string): number {
  const [h, m] = t.split(":").map((n) => parseInt(n, 10));
  return h * 60 + m;
}

const TIME_GRID = [
  "09:00", "09:15", "09:30", "09:45",
  "10:00", "10:15", "10:30", "10:45",
  "11:00", "11:15", "11:30", "11:45",
  "12:00", "12:15", "12:30", "12:45",
  "13:00", "13:15", "13:30", "13:45",
  "14:00", "14:15", "14:30", "14:45",
  "15:00", "15:15", "15:30", "15:45",
  "16:00", "16:15", "16:30", "16:45",
  "17:00", "17:15", "17:30", "17:45",
  "18:00", "18:15", "18:30", "18:45",
  "19:00", "19:15", "19:30", "19:45",
];

/** Add minutes to an "HH:mm" string and return "HH:mm". */
function addMinutesToTime(time: string, minutes: number): string {
  const [h, m] = time.split(":").map((n) => parseInt(n, 10));
  const total = h * 60 + m + minutes;
  const nh = Math.floor(total / 60);
  const nm = total % 60;
  return `${String(nh).padStart(2, "0")}:${String(nm).padStart(2, "0")}`;
}

/** Returns "HH:mm" form regardless of input being "HH:mm" or "HH:mm:ss". */
function trim(t: string): string {
  return t.length >= 5 ? t.slice(0, 5) : t;
}

/**
 * Find the active availability window covering a given time. Only the treatment
 * itself must fit inside the window — the trailing cleanup/turnover time is
 * allowed to run past the posted end time (it's on the house).
 */
export function findCoveringSlot(
  availability: SpaServiceAvailability[] | undefined,
  serviceId: string,
  date: Date,
  time: string,
  durationMinutes: number,
  cleanupMinutes: number,
  allowOutsideWindow = false
): AvailabilitySlotMatch | null {
  if (!availability) return null;
  const dow = getDay(date);
  const iso = format(date, "yyyy-MM-dd");
  const endTime = addMinutesToTime(time, durationMinutes);

  const onDate = availability.filter((a) => {
    if (a.service_id !== serviceId || !a.is_active) return false;
    if (a.starts_on && iso < a.starts_on) return false;
    return a.specific_date ? a.specific_date === iso : a.day_of_week === dow;
  });

  let matches = onDate.filter((a) => time >= trim(a.start_time) && endTime <= trim(a.end_time));

  // Staff override: allow a time outside the posted window, but still resolve
  // therapist/room from that day's configured windows.
  if (matches.length === 0 && allowOutsideWindow) matches = onDate;

  if (matches.length === 0) return null;
  // Prefer slots with both therapist and room assigned
  const best =
    matches.find((m) => m.therapist_id && m.room_id) ||
    matches.find((m) => m.therapist_id) ||
    matches.find((m) => m.room_id) ||
    matches[0];
  return {
    therapist_id: best.therapist_id,
    room_id: best.room_id,
    start_time: trim(best.start_time),
    end_time: trim(best.end_time),
  };
}


/**
 * Whether the service has any active availability windows on a given date.
 */
export function hasCoverageOnDate(
  availability: SpaServiceAvailability[] | undefined,
  serviceId: string,
  date: Date
): boolean {
  if (!availability) return false;
  const dow = getDay(date);
  const iso = format(date, "yyyy-MM-dd");
  return availability.some(
    (a) =>
      a.service_id === serviceId &&
      a.is_active &&
      (!a.starts_on || iso >= a.starts_on) &&
      (a.specific_date ? a.specific_date === iso : a.day_of_week === dow)
  );
}

/**
 * Generate selectable HH:mm start times for a given date + service. Only the
 * treatment itself must end by the window's end time — the trailing cleanup is
 * allowed to run past posted hours. Cleanup is still counted when checking
 * conflicts with existing bookings.
 */
export function generateAvailableStartTimes(
  availability: SpaServiceAvailability[] | undefined,
  serviceId: string,
  date: Date,
  durationMinutes: number,
  cleanupMinutes: number,
  bookedSlots?: BookedSlot[],
  resourceFilter?: { therapistId?: string | null; roomId?: string | null },
  minStartTime?: string, // "HH:mm" — drop slots earlier than this (used for same-day notice)
  allowOutsideWindow = false // staff override: offer the full grid regardless of posted hours
): string[] {
  if (!availability) return [];
  const dow = getDay(date);
  const iso = format(date, "yyyy-MM-dd");
  const windows = availability.filter(
    (a) =>
      a.service_id === serviceId &&
      a.is_active &&
      (!a.starts_on || iso >= a.starts_on) &&
      (a.specific_date ? a.specific_date === iso : a.day_of_week === dow)
  );
  if (windows.length === 0 && !allowOutsideWindow) return [];

  const slots = new Set<string>();
  for (const t of TIME_GRID) {
    if (minStartTime && t < minStartTime) continue;
    const endT = addMinutesToTime(t, durationMinutes);
    const fits =
      allowOutsideWindow ||
      windows.some((w) => t >= trim(w.start_time) && endT <= trim(w.end_time));
    if (!fits) continue;

    // Check booked-slot conflicts (therapist or room overlap, including 15-min cleanup)
    if (bookedSlots && bookedSlots.length > 0) {
      const newStart = toMin(t);
      const newEnd = newStart + durationMinutes + cleanupMinutes;

      // Keep a time if ANY covering resource combination is free, not just the first window.
      const covering = windows.filter(w => (t >= trim(w.start_time) && endT <= trim(w.end_time)) || allowOutsideWindow);
      const free = covering.some(w => !bookedSlots.some(b => {
        const bStart = toMin(trim(b.appointment_time));
        const bEnd = bStart + (b.duration_minutes || 0) + (b.cleanup_minutes || 0);
        if (!(newStart < bEnd && bStart < newEnd)) return false;
        const therapist = resourceFilter?.therapistId !== undefined ? resourceFilter.therapistId : w.therapist_id;
        const room = resourceFilter?.roomId !== undefined ? resourceFilter.roomId : w.room_id;
        // Only an explicit closure can block every resource. Unassigned bookings cannot.
        return (!!b.closure_date && !b.staff_id && !b.room_id) || (!!therapist && therapist === b.staff_id) || (!!room && room === b.room_id);
      }));
      if (!free) continue;
    }

    slots.add(t);
  }
  return Array.from(slots).sort();
}

export interface NextAvailable {
  date: Date;
  time: string; // "HH:mm"
}

/**
 * Scan forward (up to 60 days) starting at fromDate (inclusive) for the first date
 * with at least one bookable start time for the given service.
 */
export function findNextAvailableSlot(
  availability: SpaServiceAvailability[] | undefined,
  serviceId: string,
  fromDate: Date,
  durationMinutes: number,
  cleanupMinutes: number,
  maxDays = 60,
  closures: SpaClosureSlot[] = []
): NextAvailable | null {
  if (!availability) return null;
  for (let i = 0; i < maxDays; i++) {
    const d = addDays(fromDate, i);
    const slots = generateAvailableStartTimes(availability, serviceId, d, durationMinutes, cleanupMinutes,
      closures.filter(c => c.closure_date === format(d, "yyyy-MM-dd")));
    if (slots.length > 0) {
      return { date: d, time: slots[0] };
    }
  }
  return null;
}

/**
 * Latest possible start time for a service window (cleanup may run past the
 * window end, so it is not subtracted here).
 */
export function latestStartTime(
  windowEnd: string,
  durationMinutes: number,
  _cleanupMinutes = 0
): string {
  return addMinutesToTime(trim(windowEnd), -durationMinutes);
}

/** Get the broadest availability window (earliest start, latest end) for a service+date. */
export function getServiceWindowForDate(
  availability: SpaServiceAvailability[] | undefined,
  serviceId: string,
  date: Date
): { start: string; end: string } | null {
  if (!availability) return null;
  const dow = getDay(date);
  const iso = format(date, "yyyy-MM-dd");
  const matches = availability.filter(
    (a) =>
      a.service_id === serviceId &&
      a.is_active &&
      (!a.starts_on || iso >= a.starts_on) &&
      (a.specific_date ? a.specific_date === iso : a.day_of_week === dow)
  );
  if (matches.length === 0) return null;
  let start = "23:59";
  let end = "00:00";
  for (const m of matches) {
    const s = trim(m.start_time);
    const e = trim(m.end_time);
    if (s < start) start = s;
    if (e > end) end = e;
  }
  return { start, end };
}
