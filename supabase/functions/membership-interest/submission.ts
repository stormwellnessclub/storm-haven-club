const fields = ["first_name", "last_name", "sex", "phone", "membership_tier", "referred_by_member", "note"] as const;

/** Public resubmissions are evidence for staff, never permission to replace the original. */
export function laterSubmission(existing: Record<string, unknown>, entry: Record<string, unknown>, submittedAt: string) {
  const later = Array.isArray(existing.later_submissions) ? existing.later_submissions : [];
  const last = later[later.length - 1] ?? existing;
  if (!fields.some((f) => (entry[f] ?? null) !== (last[f] ?? null))) return null;
  return [...later, { submitted_at: submittedAt, ...Object.fromEntries(fields.map((f) => [f, entry[f] ?? null])) }].slice(-5);
}