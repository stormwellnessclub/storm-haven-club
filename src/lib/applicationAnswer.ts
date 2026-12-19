/** Missing historical answers must never be presented as an explicit No. */
export function applicationAnswer(value: unknown): string {
  if (value === true) return "Yes";
  if (value === false) return "No";
  if (value == null || (typeof value === "string" && !value.trim())) return "Not recorded";
  return String(value);
}