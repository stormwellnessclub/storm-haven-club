// Which pre-charge reminders a member is due today, and the rules for the
// card-expiry touchpoints. Pure: no Stripe, no database, so it is unit-tested.
//
// Rules (Dec 2026 audit):
// - Monthly dues: 3 days before. Annual dues (founding or annual billing): off for
//   now, see ANNUAL_DUES_REMINDER_ENABLED (14 days when on).
//   Annual Club Fee: 14 and 3 days before.
// - A freeze pauses only the dues subscription; the Annual Club Fee still charges,
//   so a freeze silences dues reminders only.
// - The amount always comes from Stripe's own preview of the next bill, so it
//   includes the processing fee and tax. Never a hard-coded price list.

export type ReminderKind =
  | "monthly_dues_3day"
  | "annual_dues_14day"
  | "annual_fee_14day"
  | "annual_fee_3day";

/**
 * Off by owner decision (Dec 2026): annual dues start a new membership year, so
 * this notice belongs with the renewal letters being planned for February 2027.
 */
export const ANNUAL_DUES_REMINDER_ENABLED = false;

export interface ReminderMember {
  is_founding_member: boolean | null;
  billing_type: string | null;
  next_billing_date: string | null; // YYYY-MM-DD
  next_annual_fee_date: string | null; // YYYY-MM-DD
}

export interface PlannedReminder {
  reminderType: ReminderKind;
  emailType: `renewal_${ReminderKind}`;
  chargeDate: string;
  /** Which subscription to preview for the exact amount. */
  subscription: "dues" | "annual_fee";
}

export interface FreezeWindow {
  start: string; // YYYY-MM-DD
  end: string | null; // YYYY-MM-DD, null = open-ended
}

export function diffDays(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T12:00:00Z`).getTime();
  const b = new Date(`${toIso}T12:00:00Z`).getTime();
  return Math.round((b - a) / 86_400_000);
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function isAnnualDues(m: ReminderMember): boolean {
  return m.is_founding_member === true || (m.billing_type || "").toLowerCase() === "annual";
}

/** True when a freeze (approved or running) covers the given date. */
export function freezeCovers(freezes: FreezeWindow[], date: string): boolean {
  return freezes.some((f) => f.start <= date && (f.end === null || f.end >= date));
}

export function planReminders(m: ReminderMember, today: string, freezes: FreezeWindow[] = []): PlannedReminder[] {
  const out: PlannedReminder[] = [];
  const push = (reminderType: ReminderKind, chargeDate: string, subscription: "dues" | "annual_fee") =>
    out.push({ reminderType, emailType: `renewal_${reminderType}`, chargeDate, subscription });

  if (m.next_billing_date && !freezeCovers(freezes, m.next_billing_date)) {
    const daysOut = diffDays(today, m.next_billing_date);
    if (isAnnualDues(m)) {
      if (ANNUAL_DUES_REMINDER_ENABLED && daysOut === 14) push("annual_dues_14day", m.next_billing_date, "dues");
    } else if (daysOut === 3) {
      push("monthly_dues_3day", m.next_billing_date, "dues");
    }
  }

  if (m.next_annual_fee_date) {
    const daysOut = diffDays(today, m.next_annual_fee_date);
    if (daysOut === 14) push("annual_fee_14day", m.next_annual_fee_date, "annual_fee");
    else if (daysOut === 3) push("annual_fee_3day", m.next_annual_fee_date, "annual_fee");
  }
  return out;
}

/** Charge dates the daily query should look for. */
export function reminderTargetDates(today: string): string[] {
  return [addDays(today, 3), addDays(today, 14)];
}

export interface SubscriptionSnapshot {
  status: string;
  pause_collection: unknown;
  cancel_at_period_end: boolean;
  cancel_at: number | null;
}

/**
 * Whether Stripe will really charge on the date we are about to announce.
 * Paused, cancelling or cancelled subscriptions get no reminder: telling a
 * member they will be charged when they will not is worse than silence.
 */
export function subscriptionWillCharge(sub: SubscriptionSnapshot, chargeDate: string): boolean {
  if (!["active", "past_due", "trialing"].includes(sub.status)) return false;
  if (sub.pause_collection) return false;
  if (sub.cancel_at_period_end) return false;
  if (sub.cancel_at) {
    const cancelDay = new Date(sub.cancel_at * 1000).toISOString().slice(0, 10);
    if (cancelDay <= chargeDate) return false;
  }
  return true;
}

// ---- Card expiry ----

export const CARD_TOUCHPOINTS = [
  { days: 7, email: true, sms: true },
  { days: 30, email: true, sms: true },
  { days: 60, email: true, sms: false },
] as const;

/**
 * The nearest touchpoint the card has reached: 10 days left → the 30-day notice.
 * (The old list ran 60, 30, 7 and always matched 60 first, so only one email
 * was ever sent and the 30- and 7-day emails and texts never went out.)
 */
export function pickCardTouchpoint(daysLeft: number) {
  if (daysLeft < 0) return null;
  return CARD_TOUCHPOINTS.find((t) => daysLeft <= t.days) ?? null;
}

/** "2027-01-09" → "January 9, 2027"; anything unparseable comes back unchanged. */
export function formatLongDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const day = String(iso).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return String(iso);
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "long", day: "numeric", year: "numeric", timeZone: "UTC",
  });
}
