// Decides whether an unfinished event reservation gets its one reminder.
export type ReminderFacts = {
  enabled: boolean;
  eventStatus: string | null;
  eventStartsAt: string | null;
  hasPaidPlace: boolean;
  placesLeft: number | null;
};

/** Why no reminder goes out, or null when it should. */
export function skipReason(f: ReminderFacts, now: number): string | null {
  if (!f.enabled) return "reminders_off";
  if (f.hasPaidPlace) return "already_reserved";
  if (f.eventStatus !== "on_sale") return "event_not_open";
  if (!f.eventStartsAt || new Date(f.eventStartsAt).getTime() <= now) return "event_passed";
  if (f.placesLeft !== null && f.placesLeft <= 0) return "event_full";
  return null;
}

/** "Friday, December 18" in club time. */
export function eventDayLabel(startsAt: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: "America/Detroit", weekday: "long", month: "long", day: "numeric" }).format(new Date(startsAt));
}
