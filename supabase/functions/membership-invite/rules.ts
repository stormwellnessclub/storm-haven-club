// Decisions for membership invitation emails, kept apart from the sending so they can be tested.

export const REMINDER_DAYS = 5;
/** A second tap or a second staff member within this window does not send the invitation again. */
export const RESEND_GUARD_SECONDS = 60;

export type InviteRow = {
  status: string;
  invite_token: string | null;
  invite_sent_at: string | null;
  reminder_due_at: string | null;
  reminder_sent_at: string | null;
};

/** Why an invitation cannot be emailed right now, or null when it can. */
export function sendBlock(row: InviteRow, now: Date): string | null {
  if (row.status === "applied") return "This person has already applied.";
  if (row.invite_sent_at && now.getTime() - new Date(row.invite_sent_at).getTime() < RESEND_GUARD_SECONDS * 1000) {
    return "An invitation was just sent to this person. Wait a minute before sending it again.";
  }
  return null;
}

/** Why the one reminder is skipped, or null when it should go out. */
export function reminderSkip(row: InviteRow, enabled: boolean): string | null {
  if (!enabled) return "follow_up_off";
  if (row.status !== "invited" || !row.invite_token) return "not_invited";
  if (!row.invite_sent_at) return "never_emailed";
  if (row.reminder_sent_at) return "already_reminded";
  return null;
}

/** The reminder is armed once per person, only with the first emailed invitation. */
export const shouldArmReminder = (row: InviteRow): boolean => !row.reminder_due_at && !row.reminder_sent_at;

export const reminderDueAt = (sentAt: Date): Date => new Date(sentAt.getTime() + REMINDER_DAYS * 24 * 60 * 60 * 1000);

/** The provider's last event, reduced to what the list shows. */
export function deliveryLabel(lastEvent: string | null | undefined): string {
  switch (lastEvent) {
    case "delivered": case "opened": case "clicked": return "delivered";
    case "bounced": return "bounced";
    case "complained": return "marked_spam";
    case "delivery_delayed": return "delayed";
    case "canceled": case "failed": return "failed";
    default: return "sent";
  }
}
