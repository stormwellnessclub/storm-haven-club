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
