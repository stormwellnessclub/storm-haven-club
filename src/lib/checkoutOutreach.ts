// Labels for the unfinished-checkout follow-up area (Campaign Studio).
export const OUTREACH_CATEGORIES = [
  { key: "event", label: "Event reservations" },
  { key: "spa", label: "Spa treatments" },
  { key: "class", label: "Fitness classes" },
  { key: "pt", label: "Personal training packages" },
  { key: "membership", label: "Membership checkout" },
  { key: "other", label: "Other purchases" },
] as const;
export const categoryLabel = (k: string) => OUTREACH_CATEGORIES.find((c) => c.key === k)?.label ?? k;

export const OUTREACH_STATES = [
  { key: "unfinished", label: "Unfinished" },
  { key: "failed_payment", label: "Card declined" },
  { key: "pending_payment", label: "Payment in progress" },
  { key: "completed", label: "Completed" },
  { key: "suppressed", label: "Not contacted" },
] as const;
export const stateLabel = (k: string) => OUTREACH_STATES.find((s) => s.key === k)?.label ?? k;

const REASONS: Record<string, string> = {
  category_off: "This category is switched off or has no wording",
  completed: "She completed it",
  card_declined: "Her card was declined, so this is not an unfinished checkout",
  payment_in_progress: "Her payment was still going through",
  unsubscribed_or_blocked: "Unsubscribed, opted out or blocked",
  event_full: "The event is full",
  event_passed: "The event has passed",
  event_not_open: "The event is not open for reservations",
  event_not_found: "The event no longer exists",
  treatment_not_offered: "The treatment is no longer offered",
  time_no_longer_available: "The time she picked is no longer open",
  offer_ended: "The offer has ended",
  first_not_sent: "The first follow-up was not sent",
  checkout_not_found: "The checkout record was not found",
  unknown_checkout: "This kind of checkout is not followed up",
  error: "Something went wrong while sending",
};
export const reasonLabel = (r: string | null | undefined) => (r ? REASONS[r] ?? r : "");

/** A category can be switched on only once the first follow-up has all three parts. */
export const firstFollowUpReady = (t: { step1_subject?: string | null; step1_body?: string | null; step1_button?: string | null }) =>
  [t.step1_subject, t.step1_body, t.step1_button].every((v) => !!String(v ?? "").trim());
