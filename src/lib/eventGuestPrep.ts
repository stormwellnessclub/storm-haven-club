// Shared rules for the staff Guest Preparation list (no React, tested).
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

const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
export const toCsv = (rows: unknown[][]) => rows.map((r) => r.map(cell).join(",")).join("\r\n");

/** The twelve signs offered in the guest form's horoscope question (same list the server accepts). */
export const HOROSCOPE_SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"] as const;
