import { format, parseISO } from "date-fns";

export interface TeamItem {
  kind: "class" | "training" | "spa" | "blocked";
  item_id: string;
  client_user_id: string | null;
  day: string;
  start_time: string;
  minutes: number;
  title: string;
  client_name: string | null;
  place: string | null;
  status: string | null;
  booked: number | null;
  capacity: number | null;
  note: string | null;
}

const STATUS: Record<string, string> = {
  pending: "Pending", confirmed: "Confirmed", checked_in: "Checked in", in_progress: "In progress",
  completed: "Completed", no_show: "No-show", cancelled: "Cancelled",
};

export const clubToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Detroit" }).format(new Date());
export const clubTime = (t: string) => format(parseISO(`2000-01-01T${t}`), "h:mm a");

/** The second line under each item: where it is, how full, and anything unusual about it. */
export function itemDetail(i: TeamItem): string {
  const booked = i.kind === "class" && i.status !== "cancelled" ? `${i.booked ?? 0} of ${i.capacity ?? 0} booked` : null;
  const status = i.status && i.status !== "scheduled" ? STATUS[i.status] ?? i.status.replace(/_/g, " ") : null;
  return [i.place, booked, status].filter(Boolean).join(", ");
}

/** Where tapping an item goes, if anywhere. */
export function itemLink(i: TeamItem, isTrainer: boolean): string | null {
  if (i.kind === "class") return i.status === "cancelled" ? null : `/team/class/${i.item_id}`;
  if (i.kind === "training" && isTrainer) return `/admin/pt/m/session/${i.item_id}`;
  return null;
}
