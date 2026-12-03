/** Normalise a person's name for comparison: lowercase, single spaces, letters only. */
const normaliseName = (value: string | null | undefined) =>
  (value ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/**
 * True when the "referred by member" answer is just the applicant's own full name
 * (often filled in by phone autofill). Partial or shared names do not count.
 */
export function isSelfReferral(referral: string | null | undefined, applicantName: string | null | undefined): boolean {
  const ref = normaliseName(referral);
  const self = normaliseName(applicantName);
  if (!ref || !self || !self.includes(" ")) return false;
  return ref === self;
}
