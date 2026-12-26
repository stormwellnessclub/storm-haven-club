// Shared rules for the staff Guest Preparation list (no React, tested).
import { csvCell } from "./csvSafe";
export const PRINT_STATUSES = [
  { value: "not_started", label: "Not started" },
  { value: "in_preparation", label: "In preparation" },
  { value: "printed", label: "Printed" },
  { value: "ready", label: "Ready" },
] as const;
export type PrintStatus = (typeof PRINT_STATUSES)[number]["value"];
export const printStatusLabel = (v: string) => PRINT_STATUSES.find((s) => s.value === v)?.label ?? "Not started";

export type PrepForm = {
  submitted_at: string | null; guest_updated_at: string | null; print_status: string; print_status_at: string | null;
  answers: { no_materials?: boolean } | null; files: unknown[] | null;
};
export type Completion = "completed" | "no_materials" | "not_yet";

/** Completed once the guest presses Submit; "nothing needed" is its own answer. */
export function completionOf(f: PrepForm): Completion {
  if (!f.submitted_at) return "not_yet";
  return f.answers?.no_materials ? "no_materials" : "completed";
}
export const completionLabel = (c: Completion) =>
  c === "completed" ? "Completed" : c === "no_materials" ? "Nothing needed" : "Not yet";

/** The guest changed something after staff marked her materials printed or ready. */
export function changedAfterPrinting(f: PrepForm): boolean {
  if (f.print_status !== "printed" && f.print_status !== "ready") return false;
  if (!f.guest_updated_at || !f.print_status_at) return false;
  return new Date(f.guest_updated_at).getTime() > new Date(f.print_status_at).getTime();
}

/** Guests type these answers themselves, so every cell is made safe for spreadsheets (no formulas run). */
export const toCsv = (rows: unknown[][]) => rows.map((r) => r.map(csvCell).join(",")).join("\r\n");

/** The twelve signs offered in the guest form's horoscope question (same list the server accepts). */
export const HOROSCOPE_SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"] as const;

export type MyEventForm = { access_token: string; event_title: string; starts_at: string; closes_at: string | null; submitted_at: string | null };
export type DashboardEventForm = { access_token: string; event_title: string; starts_at: string; completed: boolean };

/**
 * Guest forms shown on a reserved guest's dashboard: one line per event (a person holding
 * several places opens one form with a tab per guest), only until the event starts.
 */
export function dashboardEventForms(forms: MyEventForm[], now: Date = new Date()): DashboardEventForm[] {
  const byEvent = new Map<string, DashboardEventForm>();
  for (const f of forms) {
    if (new Date(f.starts_at).getTime() <= now.getTime()) continue;
    const key = `${f.event_title}|${f.starts_at}`;
    const cur = byEvent.get(key);
    if (cur) cur.completed = cur.completed && !!f.submitted_at;
    else byEvent.set(key, { access_token: f.access_token, event_title: f.event_title, starts_at: f.starts_at, completed: !!f.submitted_at });
  }
  return [...byEvent.values()];
}
