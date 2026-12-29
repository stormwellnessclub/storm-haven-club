import { clock, dayWord, daysUntil, detroitParts, isLate, plural, toMinutes, WEEKDAYS, weekdayOf, type ClubEvent, type Repeat, type SharedItem } from "./founder";

/** Rules for the assistant's own page. Everything here reads only what the owner has shared and the club's public schedule. */
export type Now = { date: string; minutes: number };
export type Step = { text: string; done: boolean };

/** Used until someone writes steps for the task itself. */
export const STARTER_STEPS = [
  "Confirm the result Storm expects and when it is needed.",
  "Check what it depends on and who can help.",
  "Record what happened and name any decision still open.",
];
export const stepsOf = (x: SharedItem): Step[] => (x.steps?.length ? x.steps : STARTER_STEPS.map((text) => ({ text, done: false })));

export const partOfDay = (minutes: number) => (minutes < 12 * 60 ? "morning" : minutes < 17 * 60 ? "afternoon" : "evening");
/** The part of the office an item belongs to. The database keeps the same rule in founder_module. */
export const moduleOf = (x: Pick<SharedItem, "kind" | "assigned">) => (x.kind === "event" ? "events" : x.kind === "note" ? "messages" : x.assigned === "owner" ? "shared" : "tasks") as "events" | "messages" | "shared" | "tasks";
export const canWork = (x: SharedItem) => (x.access ?? "own") === "own";
export const isHers = (x: SharedItem) => x.assigned === "assistant" && !x.revoked_at && (x.kind === "task" || (x.kind === "event" && !!x.event_key));
export const withStorm = (x: SharedItem) => x.stage === "review" && !x.done_at;
export const followUpDue = (x: SharedItem, nowIso: string) => !!x.follow_up_at && !x.done_at && Date.parse(x.follow_up_at) <= Date.parse(nowIso);

/** Sent back first, then follow-ups that are due, urgent, late or due today, and the rest by date. */
export function priorities(shared: SharedItem[], today: string, nowIso: string) {
  const rank = (x: SharedItem) => (x.stage === "returned" ? 0 : followUpDue(x, nowIso) ? 1 : x.urgent ? 2 : x.item_date && x.item_date <= today ? 3 : x.item_date ? 4 : 5);
  const hers = shared.filter(isHers);
  const open = hers.filter((x) => !x.done_at && !withStorm(x)).sort((a, b) =>
    rank(a) - rank(b) || (a.item_date ?? "9").localeCompare(b.item_date ?? "9") || (toMinutes(a.start_time) ?? 1440) - (toMinutes(b.start_time) ?? 1440) || a.created_at.localeCompare(b.created_at));
  const finished = hers.filter((x) => x.done_at && detroitParts(x.done_at).date === today);
  const due = open.filter((x) => rank(x) < 4);
  return { open, finished, waiting: hers.filter(withStorm), done: finished.length, total: finished.length + due.length };
}

export function whenText(x: SharedItem, today: string) {
  if (!x.item_date) return "No day yet";
  const at = toMinutes(x.start_time), day = dayWord(x.item_date, today), time = at == null ? "" : ` at ${clock(at)}`;
  return isLate(x, today) ? `Was due ${day}${time}` : `${day[0].toUpperCase()}${day.slice(1)}${time}`;
}

/** My Work. Every piece of work lands in one group, in the order these are checked. */
export type GroupKey = "late" | "mine" | "storm" | "others" | "support" | "soon" | "done";
export const GROUPS: { key: GroupKey; name: string; about: string; none: string }[] = [
  { key: "late", name: "Overdue", about: "Finish it, give it a new day, or say what is in the way.", none: "Nothing is overdue." },
  { key: "mine", name: "Assigned to me", about: "Yours to move today, or to give a day.", none: "Nothing is waiting on you today." },
  { key: "storm", name: "Waiting on Storm", about: "Sent for review, stuck, or an offer Storm has not answered.", none: "Storm owes you nothing right now." },
  { key: "others", name: "Waiting on others", about: "Someone else has the next step. Yours is to follow up.", none: "You are not waiting on anyone else." },
  { key: "support", name: "Supporting Storm", about: "Storm has these. Reply, help, or offer to take one over.", none: "Storm has not shared any of their own work with you." },
  { key: "soon", name: "Upcoming", about: "Due after today.", none: "Nothing is planned after today." },
  { key: "done", name: "Completed", about: "The latest finished work.", none: "Nothing finished yet." },
];
export function groupOfWork(x: SharedItem, today: string): GroupKey | null {
  if (x.revoked_at || x.kind === "note") return null;
  if (x.assigned === "owner") return x.kind !== "task" || x.done_at ? null : x.offer === "open" ? "storm" : "support";
  if (!isHers(x)) return null;
  if (x.done_at) return "done";
  if (!canWork(x)) return "support";
  if (x.stage === "review" || x.stage === "blocked") return "storm";
  if (x.waiting_on) return "others";
  if (isLate(x, today)) return "late";
  return x.item_date && x.item_date > today && x.stage !== "returned" ? "soon" : "mine";
}
export function groupWork(shared: SharedItem[], today: string) {
  const out: Record<GroupKey, SharedItem[]> = { late: [], mine: [], storm: [], others: [], support: [], soon: [], done: [] };
  for (const x of shared) { const g = groupOfWork(x, today); if (g) out[g].push(x); }
  const when = (x: SharedItem) => `${x.item_date ?? "9"}${x.start_time ?? "99"}${x.created_at}`;
  for (const g of GROUPS) out[g.key].sort(g.key === "done" ? (a, b) => b.done_at!.localeCompare(a.done_at!) : (a, b) => Number(b.stage === "returned") - Number(a.stage === "returned") || Number(b.urgent) - Number(a.urgent) || when(a).localeCompare(when(b)));
  out.done = out.done.slice(0, 40);
  return out;
}
export const REPEATS: [Repeat, string][] = [["daily", "Every day"], ["weekdays", "Every weekday"], ["weekly", "Every week"], ["monthly", "Every month"]];
const nth = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
export function repeatText(x: Pick<SharedItem, "repeat" | "repeat_from" | "repeat_day">) {
  if (x.repeat === "weekly" && x.repeat_from) return `Every ${WEEKDAYS[weekdayOf(x.repeat_from)]}`;
  if (x.repeat === "monthly" && x.repeat_from) return `Every month on the ${nth(x.repeat_day ?? Number(x.repeat_from.slice(8)))}`;
  return REPEATS.find(([k]) => k === x.repeat)?.[1] ?? "";
}
/** Storm's own work, shared for more than a reply, can be offered on. The database keeps the same rule. */
export const canOffer = (x: SharedItem) => x.kind === "task" && x.assigned === "owner" && !x.done_at && canWork(x) && x.offer !== "open";

export type ClassRow = { id: string; date: string; start: number; name: string; booked: number; spots: number };
export type Idea = { key: string; title: string; about: string; draft: string };
/** One idea drawn from what is really on the schedule. It names no number in the draft, because places change before a post goes out. */
export function ideaFrom(classes: ClassRow[], events: ClubEvent[], now: Now): Idea | null {
  const ahead = classes.filter((c) => c.spots > 0 && daysUntil(c.date, now.date) >= 1 && daysUntil(c.date, now.date) <= 6);
  const quiet = ahead.filter((c) => c.booked / c.spots <= 0.6).sort((a, b) => b.spots - b.booked - (a.spots - a.booked) || a.date.localeCompare(b.date) || a.start - b.start)[0];
  if (quiet) {
    const day = WEEKDAYS[weekdayOf(quiet.date)], left = quiet.spots - quiet.booked, full = ahead.find((c) => c.booked >= c.spots && c.id !== quiet.id);
    return {
      key: `class:${quiet.id}`, title: `${day}’s ${quiet.name} has ${plural(left, "open spot")}.`,
      about: `${full ? `${WEEKDAYS[weekdayOf(full.date)]}’s ${full.name} is full. ` : ""}Prepare a Story for ${day} at ${clock(quiet.start)}, using footage already approved for social.`,
      draft: `A Story for ${day}’s ${quiet.name}, ${clock(quiet.start)}\n\nFrame 1: the first sound in the room, before anyone speaks.\nFrame 2: one slow movement, close up. No faces without permission.\nFrame 3: the café table after class, and the booking link.\n\nBefore it goes out: check the places left and the link.`,
    };
  }
  const next = events.find((e) => e.date > now.date);
  return next ? {
    key: next.key, title: `One detail for ${next.title}.`, about: `It is ${dayWord(next.date, now.date)}. Suggest one small thing a guest will still be talking about on the way home.`,
    draft: `An idea for ${next.title}\n\nThe detail:\nWhere a guest first notices it:\nWhat it needs, and who can help:\nThe one decision I need from you:`,
  } : null;
}

export function recapText(shared: SharedItem[], today: string, nowIso: string) {
  const p = priorities(shared, today, nowIso), list = (l: SharedItem[], tail: (x: SharedItem) => string = () => "") => l.map((x) => `• ${x.title}${tail(x)}`).join("\n") || "None";
  const open = p.open.filter((x) => x.urgent || x.stage === "returned" || (x.item_date && x.item_date <= today));
  return `Finished today\n${list(p.finished)}\n\nStill open\n${list(open, (x) => `, ${whenText(x, today).toLowerCase()}`)}\n\nWaiting for you to look\n${list(p.waiting)}\n\nDecisions I need from you\n`;
}

/** The moment a Detroit clock shows this day and time, across the change to and from summer time. */
export function detroitMoment(date: string, time: string) {
  const want = Date.parse(`${date}T${time.slice(0, 5)}:00Z`);
  let at = want + 5 * 3_600_000;
  for (let i = 0; i < 2; i++) { const p = detroitParts(new Date(at).toISOString()); at += want - (Date.parse(`${p.date}T00:00:00Z`) + p.minutes * 60_000); }
  return new Date(at).toISOString();
}
