// Which existing Stripe customer the membership application's card step may reuse.
// The public form is reachable by anyone who types an email, so it must never attach
// a new card step to a member's or client's existing payment record.

export interface CustomerLike {
  id: string;
  deleted?: boolean;
  metadata?: Record<string, string> | null;
}

/**
 * Staff adding a card for an applicant may reuse any customer on that email.
 * Everyone else may only reuse a customer the application form itself created,
 * and only while no membership or client account is attached to it.
 */
export function pickApplicationCustomer(
  customers: CustomerLike[],
  linkedCustomerIds: Iterable<string>,
  callerIsStaff: boolean,
): string | null {
  const live = customers.filter((c) => !c.deleted);
  if (callerIsStaff) return live[0]?.id ?? null;
  const linked = new Set(linkedCustomerIds);
  const own = live.find((c) => c.metadata?.source === "membership_application" && !linked.has(c.id));
  return own?.id ?? null;
}

/** What the public confirmation email does: send once per recent application, otherwise stay quiet. */
export function publicConfirmationDecision(hasRecentApplication: boolean, alreadySent: boolean): "send" | "quiet" {
  return hasRecentApplication && !alreadySent ? "send" : "quiet";
}

/** Escape % _ and \ so an email is matched literally by ilike. */
export function likeLiteral(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}
