// Instant staff alerts: which new requests/bookings text the owner right away, and the wording.
// Same-day means the requested date is today in Michigan time. Everything else waits for the digest.
export type AlertKind = "spa_request" | "pt_request" | "spa_booking";

export function detroitToday(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Detroit", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function isSameDay(dates: Array<string | null | undefined>, now: Date): boolean {
  const today = detroitToday(now);
  return dates.some((d) => !!d && String(d).slice(0, 10) === today);
}

/** "15:00" / "15:00:00" -> "3:00 PM"; anything else (free text) is returned as written. */
export function fmtTime(t: string | null | undefined): string {
  const raw = String(t ?? "").trim();
  const m = raw.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!m) return raw;
  const h = Number(m[1]);
  return `${h % 12 === 0 ? 12 : h % 12}:${m[2]} ${h >= 12 ? "PM" : "AM"}`;
}

/** "2026-12-19" -> "today (Sat, Dec 19)" or "Sun, Dec 20". */
export function fmtDate(d: string | null | undefined, now: Date): string {
  const day = String(d ?? "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return "date not given";
  const label = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" }).format(new Date(`${day}T12:00:00Z`));
  return day === detroitToday(now) ? `today (${label})` : label;
}

export function fmtWhen(d: string | null | undefined, t: string | null | undefined, now: Date): string {
  const time = fmtTime(t);
  return time ? `${fmtDate(d, now)} at ${time}` : fmtDate(d, now);
}

export function fmtWho(name: string | null | undefined, phone: string | null | undefined): string {
  const n = String(name ?? "").trim() || "Name not given";
  const p = String(phone ?? "").trim();
  return p ? `${n} (${p})` : n;
}

export const ALERT_LABEL: Record<AlertKind, string> = {
  spa_request: "Same-day spa request",
  pt_request: "Same-day PT request",
  spa_booking: "New spa booking",
};

// Therapist alerts never inherit the owner's setup/source notes or client phone.
export function therapistBookingAlert(a: {
  status: string; staff_id: string | null; service_name: string | null;
  duration_minutes: number | null; appointment_date: string; appointment_time: string;
}, therapist: { id: string; phone: string | null; is_active: boolean } | null,
name: string | null, now: Date) {
  if (a.status === "cancelled" || !a.staff_id || !therapist ||
      therapist.id !== a.staff_id || !therapist.is_active || !therapist.phone?.trim()) return null;
  return {
    phone: therapist.phone,
    variables: {
      what: "Your new spa booking", who: String(name ?? "").trim() || "Name not given",
      service: `${a.service_name || "Spa service"} (${a.duration_minutes == null ? "duration not recorded" : `${a.duration_minutes} minutes`})`,
      when: `${fmtWhen(a.appointment_date, a.appointment_time, now)} (Michigan time)`, note: "",
    },
  };
}

// Assignment is provisional: a request never becomes a confirmed booking through an alert.
export function therapistRequestAlert(r: {
  status: string; assigned_therapist_id: string | null; name: string; service_name: string;
  requested_date: string | null; requested_time: string | null; preferred_time: string | null;
}, therapist: { id: string; phone: string | null; is_active: boolean } | null,
 duration: number | null, now: Date) {
  if (!['new', 'contacted'].includes(r.status) || !r.assigned_therapist_id ||
      !therapist?.is_active || !therapist.phone?.trim() || therapist.id !== r.assigned_therapist_id) return null;
  return { phone: therapist.phone, variables: {
    what: 'Your spa request', who: r.name || 'Name not given',
    service: `${r.service_name} (${duration == null ? 'duration not recorded' : `${duration} minutes`})`,
    when: `${fmtWhen(r.requested_date, r.requested_time || r.preferred_time, now)} (Michigan time)`, note: '',
  }};
}
