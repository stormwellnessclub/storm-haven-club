import { formatInTimeZone } from "date-fns-tz";

export const FRONT_DESK_EVENT_STATUSES = ["on_sale", "announced", "sold_out", "closed", "completed"];
export const isEventToday = (startsAt: string, now = new Date()) =>
  formatInTimeZone(startsAt, "America/Detroit", "yyyy-MM-dd") === formatInTimeZone(now, "America/Detroit", "yyyy-MM-dd");