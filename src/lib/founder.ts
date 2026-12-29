import { payPeriod } from "@/lib/payroll";

/** Rules for the Founder dashboard. Dates are Detroit calendar days (YYYY-MM-DD); times are minutes after midnight. */
export type Side = "owner" | "assistant";
export type BrandKind = "brand_launch" | "brand_idea" | "brand_rhythm" | "brand_target" | "brand_roadmap";
export type Stage = "idea" | "picked" | "filmed" | "posted";
export type PrivateItem = {
  id: string; kind: "task" | BrandKind; title: string; note: string | null; topic: string | null;
  item_date: string | null; start_time: string | null; minutes: number | null; weekday: number | null;
  stage: Stage; goal: number | null; progress: number; sort_order: number; done_at: string | null; created_at: string;
  life?: "office" | "content" | "training" | "protected" | "personal";
  series_id?: string | null; visibility?: "private" | "busy" | "limited" | "shared" | "collab" | null; share_show?: string[]; share_words?: string | null;
};
export type Repeat = "daily" | "weekdays" | "weekly" | "monthly";
export type SharedItem = {
  id: string; kind: "task" | "event" | "note"; title: string; note: string | null; event_key: string | null; template_key: string | null;
  item_date: string | null; start_time: string | null; minutes: number | null; assigned: Side; urgent: boolean;
  done_at: string | null; done_by: Side | null; created_by: Side | null; created_at: string;
  access?: "reply" | "own" | "time"; stage?: "shared" | "accepted" | "working" | "blocked" | "review" | "returned" | "done"; needs_review?: boolean; revoked_at?: string | null; case_id?: string | null;
  steps?: { text: string; done: boolean }[] | null; follow_up_at?: string | null;
  repeat?: Repeat | null; repeat_from?: string | null; repeat_day?: number | null; repeat_by?: Side | null; repeat_of?: string | null; waiting_on?: string | null;
  offer?: "open" | "yes" | "no" | null; offer_words?: string | null; offer_reply?: string | null; offer_at?: string | null;
};
export type ClubEvent = { key: string; title: string; date: string; start: number | null; minutes: number; place: string | null; source: "club" | "private" | "own"; link: string | null; round?: string | null; places?: number | null; replyBy?: string | null; guests?: number | null };
/** What is happening with an event right now, from the same records the Events portal reads. */
export type EventNumbers = {
  going?: number; cannot?: number; waiting?: number; sold?: number; waitlist?: number; requests?: number; portalOpen?: number; portalTotal?: number;
  people?: { going: string[]; waiting: string[]; cannot: string[] };
  book?: string | null; vote?: { title: string | null; votes: number; total: number; closes: string } | null;
};
export type FounderSettings = {
  payday_offset_days: number | null; brand_start: string | null; daily_writing?: boolean;
  day_start?: string; day_end?: string; buffer_minutes?: number; max_run_minutes?: number; max_work_minutes?: number; decisions_a_day?: number; jobs_a_day?: number; paused?: boolean; metrics?: string[]; instructor_id?: string | null; thought_draft?: string | null;
};
export type PayrollRecord = { start_date: string; end_date: string; status: string; sent_at: string | null };
export type Busy = { date: string; start: number; minutes: number };

/* ------------------------------------------------------------ days and times */
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
export const addDays = (d: string, n: number) => new Date(ms(d) + n * 86_400_000).toISOString().slice(0, 10);
export const daysUntil = (d: string, today: string) => Math.round((ms(d) - ms(today)) / 86_400_000);
export const weekdayOf = (d: string) => new Date(ms(d)).getUTCDay();
export const weekStart = (d: string) => addDays(d, -((weekdayOf(d) + 6) % 7));
const say = (d: string, o: Intl.DateTimeFormatOptions) => new Date(ms(d)).toLocaleDateString("en-US", { ...o, timeZone: "UTC" });
export const longDay = (d: string) => say(d, { weekday: "long", month: "long", day: "numeric" });
export const shortDay = (d: string) => say(d, { weekday: "short", month: "short", day: "numeric" });
export const monthDay = (d: string) => say(d, { month: "short", day: "numeric" });
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** "today", "tomorrow", "Thursday" or "Thu, Jan 14" */
export function dayWord(d: string, today: string) {
  const n = daysUntil(d, today);
  return n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : n > 1 && n < 7 ? WEEKDAYS[weekdayOf(d)] : shortDay(d);
}
export const toMinutes = (t: string | null | undefined) => (t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) : null);
export const toTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const clock = (m: number) => `${((Math.floor(m / 60) + 11) % 12) + 1}${m % 60 ? ":" + String(m % 60).padStart(2, "0") : ""} ${m < 720 ? "am" : "pm"}`;
export const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;
/** Detroit day and minute for a timestamp (events are stored as instants). */
export function detroitParts(iso: string) {
  const s = new Date(iso).toLocaleString("sv-SE", { timeZone: "America/Detroit" });
  return { date: s.slice(0, 10), minutes: Number(s.slice(11, 13)) * 60 + Number(s.slice(14, 16)) };
}
export const firstFreeDay = (now: { date: string; minutes: number }) => (now.minutes < 16 * 60 ? now.date : addDays(now.date, 1));

/** Reads a quick note such as "call the florist tomorrow at 3pm" into a title, a day and a time. */
export function readQuick(text: string, today: string) {
  let title = text.trim(), date: string | null = null, start: number | null = null;
  const take = (re: RegExp) => { const m = title.match(re); if (m) title = title.replace(m[0], " "); return m; };
  const t = take(/\s(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  if (t && Number(t[1]) >= 1 && Number(t[1]) <= 12) start = (Number(t[1]) % 12 + (t[3].toLowerCase() === "pm" ? 12 : 0)) * 60 + Number(t[2] ?? 0);
  const d = take(/\s(?:on\s+|by\s+)?(today|tomorrow|(?:next\s+)?(?:sun|mon|tues|wednes|thurs|fri|satur)day)\s*$/i) ?? take(/\s(?:on\s+|by\s+)?(today|tomorrow)\b/i);
  if (d) {
    const w = d[1].toLowerCase();
    if (w === "today") date = today;
    else if (w === "tomorrow") date = addDays(today, 1);
    else { const i = WEEKDAYS.findIndex((x) => w.endsWith(x.toLowerCase())); date = addDays(today, ((i - weekdayOf(today) + 7) % 7 || 7)); }
  }
  title = title.replace(/\s+/g, " ").trim();
  if (!title) return { title: text.trim().slice(0, 300), date: null, start: null };
  return { title: (title[0].toUpperCase() + title.slice(1)).slice(0, 300), date: date ?? (start != null ? today : null), start };
}

/* ------------------------------------------------------------ free time */
/** First open stretch between 9 and 6 in the next two weeks, leaving 15 minutes around everything else. */
export function findTime(length: number, busy: Busy[], now: { date: string; minutes: number }, days = 14, onlyWeekday?: number) {
  for (let i = 0; i < days; i++) {
    const date = addDays(now.date, i);
    if (onlyWeekday != null ? weekdayOf(date) !== onlyWeekday : [0, 6].includes(weekdayOf(date))) continue;
    let at = Math.max(9 * 60, i === 0 ? Math.ceil((now.minutes + 20) / 30) * 30 : 0);
    const day = busy.filter((b) => b.date === date).sort((a, b) => a.start - b.start);
    for (const b of day) {
      if (b.start - 15 >= at + length) break;
      at = Math.max(at, Math.ceil((b.start + b.minutes + 15) / 15) * 15);
    }
    if (at + length <= 18 * 60) return { date, start: at };
  }
  return null;
}

/* ------------------------------------------------------------ my list */
export type Group = "pay" | "email" | "call" | "buy";
export const GROUPS: Record<Group, { title: string; many: (n: number) => string; each: number }> = {
  pay: { title: "Payments and charges", many: (n) => `${n} payments and charges`, each: 10 },
  email: { title: "Emails to write", many: (n) => `${n} emails`, each: 10 },
  call: { title: "Calls and texts", many: (n) => `${n} calls and texts`, each: 10 },
  buy: { title: "Things to buy or order", many: (n) => `${n} orders`, each: 10 },
};
export function groupOf(title: string): Group | null {
  const t = title.toLowerCase();
  if (/\b(pay|payment|payments|charge|charges|invoice|bill|bills|refund|deposit|balance)\b/.test(t)) return "pay";
  if (/\b(email|emails|e-mail|reply|respond)\b/.test(t)) return "email";
  if (/\b(call|text|phone|ring|follow up)\b/.test(t)) return "call";
  if (/\b(buy|order|purchase|reorder|shop for)\b/.test(t)) return "buy";
  return null;
}
export const isOpen = (x: { done_at: string | null }) => !x.done_at;
export const myTasks = (p: PrivateItem[]) => p.filter((x) => x.kind === "task" && isOpen(x));
export const slipped = (list: PrivateItem[], now: { date: string; minutes: number }) =>
  myTasks(list).filter((x) => {
    if (!x.item_date) return false;
    const s = toMinutes(x.start_time);
    return x.item_date < now.date || (x.item_date === now.date && s != null && s + (x.minutes ?? 30) < now.minutes);
  }).sort((a, b) => (a.item_date! + (a.start_time ?? "")).localeCompare(b.item_date! + (b.start_time ?? "")));
export const undated = (list: PrivateItem[], g: Group) => myTasks(list).filter((x) => !x.item_date && groupOf(x.title) === g);
export const sittingLength = (n: number, each = 10) => Math.min(120, Math.max(30, Math.ceil((n * each) / 30) * 30));

/* ------------------------------------------------------------ assistant */
export const isLate = (x: { done_at: string | null; item_date: string | null }, today: string) => isOpen(x) && !!x.item_date && x.item_date < today;
export const withRay = (s: SharedItem[]) => s.filter((x) => x.kind === "task" && x.assigned === "assistant" && isOpen(x));
/** Undated work: replies first, schedules next, one each working day, keeping club event days clear. */
export function suggestDates(items: SharedItem[], events: ClubEvent[], today: string) {
  const w = (x: SharedItem) => (["email", "call"].includes(groupOf(x.title) ?? "") ? 0 : /schedule/i.test(x.title) ? 1 : 2);
  const taken = new Set(events.map((e) => e.date));
  let i = 0;
  return withRay(items).filter((x) => !x.item_date)
    .sort((a, b) => Number(b.urgent) - Number(a.urgent) || w(a) - w(b) || a.created_at.localeCompare(b.created_at)).slice(0, 6)
    .map((item) => {
      let date: string;
      do date = addDays(today, ++i); while (i < 40 && ([0, 6].includes(weekdayOf(date)) || taken.has(date)));
      return { item, date };
    });
}

/* ------------------------------------------------------------ events */
/** Starter lists: [key, days before, what has to be finished]. Everything can be changed, removed or added to. */
type Step = [string, number, string];
const CLUB_STEPS: Step[] = [
  ["host", 21, "Confirm the host and what they need"], ["page", 21, "Check the event page, photo and price"],
  ["message", 14, "Prepare the invitation in Campaign Studio"], ["space", 10, "Plan the room, music and flow"],
  ["supplies", 7, "Order food, drinks and supplies"], ["staff", 5, "Decide who is working"],
  ["remind", 2, "Check the guest list and reminder"], ["setup", 1, "Set up the room"],
  ["photos", 0, "Take photos and a short video"], ["thanks", -1, "Send thank-yous and note what to change"],
];
const PRIVATE_STEPS: Step[] = [
  ["details", 14, "Confirm the time, guest count and room"], ["agreement", 10, "Check the agreement and balance"],
  ["menu", 7, "Confirm food, drinks and setup"], ["staff", 5, "Decide who is working"], ["setup", 1, "Set up the room"], ["thanks", -1, "Send a thank-you"],
];
export const starterSteps = (e: ClubEvent, today: string) =>
  (e.source === "private" ? PRIVATE_STEPS : CLUB_STEPS).map(([template_key, n, title]) => {
    const by = addDays(e.date, -n);
    return { event_key: e.key, template_key, title, item_date: by < today && e.date >= today ? today : by, kind: "event" as const, assigned: "assistant" as Side };
  });
export const stepsFor = (s: SharedItem[], key: string) =>
  s.filter((x) => x.kind === "event" && x.event_key === key).sort((a, b) =>
    Number(!!a.done_at) - Number(!!b.done_at) || Number(b.urgent) - Number(a.urgent) || (a.item_date ?? "9").localeCompare(b.item_date ?? "9") || a.created_at.localeCompare(b.created_at));
/** The figures to show for an event, in the order they matter. */
export function eventFigures(e: ClubEvent, n: EventNumbers): { n: number; label: string }[] {
  const out: { n: number; label: string }[] = [];
  if (n.going != null) out.push({ n: n.going, label: "going" }, { n: n.waiting ?? 0, label: "no answer yet" }, { n: n.cannot ?? 0, label: "can’t make it" });
  if (n.sold != null) out.push({ n: n.sold, label: e.places ? `of ${e.places} places taken` : "places taken" });
  if (n.waitlist) out.push({ n: n.waitlist, label: "on the waitlist" });
  if (n.requests) out.push({ n: n.requests, label: n.requests === 1 ? "guest request to answer" : "guest requests to answer" });
  if (e.guests != null) out.push({ n: e.guests, label: "guests expected" });
  if (n.portalOpen) out.push({ n: n.portalOpen, label: `of ${n.portalTotal} portal tasks open` });
  return out;
}

export function eventState(s: SharedItem[], e: ClubEvent, today: string) {
  const steps = stepsFor(s, e.key), open = steps.filter(isOpen);
  return { steps, open, done: steps.length - open.length, urgent: open.filter((x) => x.urgent), late: open.filter((x) => isLate(x, today)), days: daysUntil(e.date, today) };
}

/* ------------------------------------------------------------ payroll */
/** The last finished pay period and the next one, from the same two-week cycle as the Payroll page. */
export function payrollState(records: PayrollRecord[], settings: FounderSettings | null | undefined, today: string) {
  const read = (o: number) => {
    const p = payPeriod(o, today), rec = records.find((r) => r.start_date === p.start && r.end_date === p.end);
    return { ...p, payday: settings?.payday_offset_days ? addDays(p.end, settings.payday_offset_days) : null, state: rec ? (rec.sent_at ? "sent" as const : "approved" as const) : "open" as const };
  };
  return { due: read(-1), current: read(0), next: read(1), after: read(2) };
}

/* ------------------------------------------------------------ my brand */
export const STAGES: { key: Stage; label: string; next: string | null }[] = [
  { key: "idea", label: "Ideas", next: "Film this next" },
  { key: "picked", label: "To film", next: "Mark filmed" },
  { key: "filmed", label: "Filmed", next: "Mark posted" },
  { key: "posted", label: "Posted", next: null },
];
export const nextStage = (s: Stage) => STAGES[Math.min(STAGES.length - 1, STAGES.findIndex((x) => x.key === s) + 1)].key;
/** Ideas to film next: anything picked, then one from each topic in turn so a session never covers a single theme. */
export function filmNext(items: PrivateItem[], n: number) {
  const bySort = (a: PrivateItem, b: PrivateItem) => a.sort_order - b.sort_order;
  const all = items.filter((x) => x.kind === "brand_idea"), picked = all.filter((x) => x.stage === "picked").sort(bySort);
  const topics = [...new Set([...all].sort(bySort).map((x) => x.topic))].map((t) => ({
    ideas: all.filter((x) => x.topic === t && x.stage === "idea").sort(bySort),
    used: all.filter((x) => x.topic === t && x.stage !== "idea").length,
  })).sort((a, b) => a.used - b.used);
  const rest: PrivateItem[] = [];
  for (let i = 0; rest.length < n && topics.some((t) => t.ideas[i]); i++) for (const t of topics) if (t.ideas[i]) rest.push(t.ideas[i]);
  return [...picked, ...rest].slice(0, n);
}
export const BRAND_DAYS = 90;
/** Where a 90-day target should be by now, so "behind" means something. */
export function targetPace(x: PrivateItem, start: string | null, today: string) {
  if (!start || !x.goal) return null;
  const day = Math.min(BRAND_DAYS, Math.max(0, daysUntil(today, start)));
  const expected = Math.floor((x.goal * day) / BRAND_DAYS);
  return { expected, behind: Math.max(0, expected - x.progress), daysLeft: BRAND_DAYS - day };
}
export const currentRoadmap = (items: PrivateItem[], today: string) => {
  const topics = [...new Map(items.filter((x) => x.kind === "brand_roadmap" && x.item_date).sort((a, b) => a.item_date!.localeCompare(b.item_date!)).map((x) => [x.topic, x.item_date!])).entries()];
  const now = [...topics].reverse().find(([, d]) => d <= today) ?? topics[0];
  return now ? { topic: now[0], starts: now[1], items: items.filter((x) => x.kind === "brand_roadmap" && x.topic === now[0]).sort((a, b) => a.sort_order - b.sort_order) } : null;
};

export type NewBrandItem = Pick<PrivateItem, "kind" | "title" | "note" | "topic" | "weekday" | "minutes" | "goal" | "item_date" | "sort_order">;
/** Reads a pasted plan. "# Heading" starts a section, "- line" is an item, and an indented line adds a note to it. */
export function readBrandPlan(text: string): NewBrandItem[] {
  const out: NewBrandItem[] = [];
  let kind: BrandKind | null = null, topic: string | null = null, date: string | null = null;
  for (const raw of text.split(/\r?\n/)) {
    const head = raw.match(/^#+\s*(.+)$/);
    if (head) {
      const [name, ...rest] = head[1].split(":").map((x) => x.trim()), n = name.toLowerCase();
      kind = /launch/.test(n) ? "brand_launch" : /idea/.test(n) ? "brand_idea" : /rhythm|weekly/.test(n) ? "brand_rhythm" : /target/.test(n) ? "brand_target" : /roadmap/.test(n) ? "brand_roadmap" : null;
      date = rest.join(" ").match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? null;
      topic = rest.join(": ").replace(/\d{4}-\d{2}-\d{2}/, "").trim().slice(0, 120) || null;
      continue;
    }
    const item = raw.match(/^\s*[-*•]\s+(.+)$/);
    if (!item) { if (raw.trim() && /^\s{2,}/.test(raw) && out.length && kind) out[out.length - 1].note = [out[out.length - 1].note, raw.trim()].filter(Boolean).join("\n"); continue; }
    if (!kind) continue;
    let title = item[1].trim(), weekday: number | null = null, minutes: number | null = null, goal: number | null = null;
    if (kind === "brand_rhythm") {
      const m = title.match(/^(\w+)(?:,\s*(\d+)\s*min\w*)?\s*:\s*(.+)$/), d = m ? WEEKDAYS.findIndex((w) => w.toLowerCase() === m[1].toLowerCase()) : -1;
      if (!m || d < 0) continue;
      weekday = d; minutes = m[2] ? Number(m[2]) : null; title = m[3];
    }
    if (kind === "brand_target") {
      const m = title.match(/^(\d+)\s+(.+)$/);
      if (!m) continue;
      goal = Number(m[1]); title = m[2][0].toUpperCase() + m[2].slice(1);
    }
    out.push({ kind, title: title.slice(0, 300), note: null, topic, weekday, minutes, goal, item_date: kind === "brand_roadmap" ? date : null, sort_order: out.length });
  }
  return out;
}
export const notAddedYet = (plan: NewBrandItem[], have: PrivateItem[]) => {
  const k = (x: { kind: string; title: string; weekday: number | null }) => `${x.kind}|${x.weekday ?? ""}|${x.title.toLowerCase()}`, seen = new Set(have.map(k));
  return plan.filter((x) => !seen.has(k(x)) && seen.add(k(x)));
};

/* ------------------------------------------------------------ what needs you */
export type PageKey = "today" | "inbox" | "decisions" | "team" | "calendar" | "list" | "events" | "brand" | "assistant" | "payroll" | "marketing" | "settings" | "health";
export type Action =
  | { do: "open"; page: PageKey; event?: string }
  | { do: "link"; to: string }
  | { do: "moveSlipped"; ids: string[]; date: string }
  | { do: "sitting"; ids: string[]; title: string; date: string; start: number; minutes: number }
  | { do: "rayDates"; dates: { id: string; date: string }[] }
  | { do: "startList"; event: ClubEvent }
  | { do: "film"; ids: string[]; titles: string[]; date: string; start: number; minutes: number }
  | { do: "finish"; id: string };
export type Suggestion = { key: string; rank: number; title: string; why: string; list: string[]; actions: { label: string; action: Action }[] };
export type ClubCounts = { spa: number; events: number; invitations: number; payments: number; duties: number };
export type FounderData = {
  now: { date: string; minutes: number }; mine: PrivateItem[]; shared: SharedItem[]; events: ClubEvent[]; settings: FounderSettings | null;
  payroll: PayrollRecord[] | null; classesThrough: string | null; busy: Busy[];
};

export function suggestions(d: FounderData): Suggestion[] {
  const out: Suggestion[] = [], today = d.now.date;
  const add = (rank: number, key: string, title: string, why: string, list: string[], actions: Suggestion["actions"]) => out.push({ rank, key, title, why, list, actions });
  const go = (page: PageKey, label: string, event?: string) => ({ label, action: { do: "open", page, event } as Action });

  if (d.payroll) {
    const p = payrollState(d.payroll, d.settings, today), due = p.due, left = due.payday ? daysUntil(due.payday, today) : null;
    // Stays until it is marked sent, even after payday: a late payroll must never drop off the page.
    if (due.state !== "sent")
      add(left != null && left <= 3 ? 96 : 78, `pay-${due.start}-${due.state}`,
        due.state === "open" ? `Check payroll for ${monthDay(due.start)} to ${monthDay(due.end)}` : `Send the approved payroll for ${monthDay(due.start)} to ${monthDay(due.end)}`,
        `${due.payday ? `Payday ${left! < 0 ? "was" : "is"} ${dayWord(due.payday, today)}. ` : ""}${due.state === "open" ? "That pay period is finished and nobody has approved it yet." : "It is approved but not marked as sent."}`, [],
        [{ label: "Open payroll", action: { do: "link", to: "/admin/payroll" } }]);
    if (!d.settings?.payday_offset_days) add(40, "payday", "Tell me when payday is", "I already know your two-week pay periods. Add the payday once and I will count down to every one.", [], [go("payroll", "Set my payday")]);
  }

  for (const e of d.events) {
    const s = eventState(d.shared, e, today);
    if (s.days < 0 || s.days > 21) continue;
    if (!s.steps.length) { if (s.days <= 14 || e.source !== "own") add(s.days <= 7 ? 84 : 56, `start-${e.key}`, `${e.title} has no list yet`, `It is ${dayWord(e.date, today)}. I can start one with the usual steps and dates, and your assistant will see it right away.`, [], [{ label: "Start the list", action: { do: "startList", event: e } }, go("events", "Look at the event", e.key)]); continue; }
    if (!s.open.length || !(s.urgent.length || s.late.length || s.days <= 3)) continue;
    const first = [...s.urgent, ...s.late.filter((x) => !x.urgent), ...s.open.filter((x) => !x.urgent && !s.late.includes(x))];
    add(s.urgent.length || s.days <= 3 ? 90 : 66, `event-${e.key}`, `${e.title} is ${dayWord(e.date, today)}`,
      `${plural(s.open.length, "step")} still open${s.urgent.length ? `, ${s.urgent.length} urgent` : ""}${s.late.length ? `, ${s.late.length} past the date` : ""}.`, first.slice(0, 3).map((x) => x.title), [go("events", "Open the list", e.key)]);
  }

  const asked = d.shared.filter((x) => x.kind === "task" && x.assigned === "owner" && isOpen(x) && (x.urgent || (x.item_date && x.item_date <= today)));
  if (asked.length) add(asked.some((x) => x.urgent) ? 92 : 74, `asked-${asked.map((x) => x.id).join()}`, asked.length === 1 ? `Your assistant needs you: ${asked[0].title}` : `Your assistant needs ${asked.length} things from you`, "Answer these first so they can keep moving.", asked.length === 1 ? [] : asked.slice(0, 5).map((x) => x.title), [go("list", "Open my list")]);

  const late = slipped(d.mine, d.now), to = firstFreeDay(d.now);
  if (late.length) add(70, `late-${late.length}-${today}`, late.length === 1 ? `“${late[0].title}” is still open` : `${late.length} things you planned are still open`, "Tick off what got done and move the rest.", late.length === 1 ? [] : late.slice(0, 4).map((x) => x.title),
    [{ label: `Move ${late.length === 1 ? "it" : "them"} to ${dayWord(to, today)}`, action: { do: "moveSlipped", ids: late.map((x) => x.id), date: to } }, go("list", "Tick some off")]);

  for (const g of Object.keys(GROUPS) as Group[]) {
    const l = undated(d.mine, g), n = sittingLength(l.length, GROUPS[g].each), t = l.length > 1 ? findTime(n, d.busy, d.now) : null;
    if (t) add(g === "pay" ? 68 : 58, `sit-${g}-${l.length}`, `Do ${GROUPS[g].many(l.length)} in one sitting`, "None of them has a day yet. One block of time clears them all.", l.slice(0, 5).map((x) => x.title),
      [{ label: `Set aside ${n} minutes ${dayWord(t.date, today)} at ${clock(t.start)}`, action: { do: "sitting", ids: l.map((x) => x.id), title: GROUPS[g].title, ...t, minutes: n } }, go("list", "Pick my own time")]);
  }

  const dates = suggestDates(d.shared, d.events, today);
  if (dates.length) add(62, `ray-${dates.length}`, `Give your assistant ${dates.length === 1 ? "a date" : "dates"} for ${plural(dates.length, "task")}`, "Work without a date slips. This is the order I suggest.", dates.map((x) => `${x.item.title}: ${dayWord(x.date, today)}`),
    [{ label: dates.length === 1 ? "Use this date" : "Use these dates", action: { do: "rayDates", dates: dates.map((x) => ({ id: x.item.id, date: x.date })) } }, go("assistant", "Choose my own")]);

  if (d.classesThrough && daysUntil(d.classesThrough, today) < 14) add(daysUntil(d.classesThrough, today) < 7 ? 86 : 72, `classes-${d.classesThrough}`, d.classesThrough < today ? "There are no upcoming classes on the schedule" : `Classes are only on the schedule through ${shortDay(d.classesThrough)}`, "Members can’t book past that day until more classes are added.", [], [{ label: "Open class schedules", action: { do: "link", to: "/admin/class-schedules" } }]);

  const brand = d.mine.filter((x) => x.kind !== "task");
  if (brand.length) {
    const film = brand.filter((x) => x.kind === "brand_rhythm" && isOpen(x) && /record|film/i.test(x.title)).sort((a, b) => (b.minutes ?? 0) - (a.minutes ?? 0))[0];
    const booked = d.mine.some((x) => x.kind === "task" && x.item_date && x.item_date >= today && /^film/i.test(x.title));
    if (film && !booked) {
      const minutes = film.minutes ?? 60, ideas = filmNext(brand, 3), t = findTime(minutes, d.busy, d.now, 14, film.weekday ?? undefined);
      if (t && ideas.length) add(60, `film-${t.date}`, `Film your next ${ideas.length === 1 ? "video" : `${ideas.length} videos`} ${dayWord(t.date, today)}`, `${WEEKDAYS[film.weekday!]} is your filming day. I picked different topics so the week feels like all of you.`, ideas.map((x) => x.title),
        [{ label: `Set aside ${minutes} minutes at ${clock(t.start)}`, action: { do: "film", ids: ideas.map((x) => x.id), titles: ideas.map((x) => x.title), ...t, minutes } }, go("brand", "Pick other ideas")]);
    }
    const step = brand.filter((x) => x.kind === "brand_launch" && isOpen(x)).sort((a, b) => a.sort_order - b.sort_order)[0];
    if (step) add(52, `launch-${step.id}`, step.title, "This is the next step in launching your personal brand.", [], [go("brand", "Open my brand"), { label: "It’s done", action: { do: "finish", id: step.id } }]);
  }
  return out.sort((a, b) => b.rank - a.rank);
}
