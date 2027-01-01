/**
 * May someone who already has a membership on record send a new application?
 * Ended memberships may. A sponsored member may while still active, but only with the
 * private link their ending email carries. Everyone else already has a membership.
 */
export function mayReapply(m: { status: string; subscription_status: string | null }, invited: boolean): boolean {
  if (m.status === "cancelled" || m.status === "expired") return true;
  return invited && m.subscription_status === "sponsored";
}

/** Why an application cannot be approved yet, or null. Approving during a sponsorship would create no new membership. */
export function sponsorshipStillRunning(
  m: { status: string; subscription_status: string | null; membership_end_date: string | null } | null,
  formatDate: (iso: string) => string,
): string | null {
  if (!m || m.subscription_status !== "sponsored" || m.status === "cancelled" || m.status === "expired") return null;
  return m.membership_end_date
    ? `Their sponsored membership runs through ${formatDate(m.membership_end_date)}. Approve this application after that day, so the new membership can start. Nothing was charged or changed.`
    : "They still have a sponsored membership with no end date. End it first, then approve this application. Nothing was charged or changed.";
}
