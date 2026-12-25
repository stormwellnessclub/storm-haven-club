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
 * The public form never reuses one: anyone can type any email there, so an email
 * match does not prove the visitor is that applicant. It always gets a new record.
 */
export function pickApplicationCustomer(
  customers: CustomerLike[],
  _linkedCustomerIds: Iterable<string>,
  callerIsStaff: boolean,
): string | null {
  if (!callerIsStaff) return null;
  const live = customers.filter((c) => !c.deleted);
  return live[0]?.id ?? null;
}

/** What the public confirmation email does: send once per recent application, otherwise stay quiet. */
export function publicConfirmationDecision(hasRecentApplication: boolean, alreadySent: boolean): "send" | "quiet" {
  return hasRecentApplication && !alreadySent ? "send" : "quiet";
}

/** Escape % _ and \ so an email is matched literally by ilike. */
export function likeLiteral(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}
