import { addDays, clock, daysUntil, dayWord, plural, toMinutes, WEEKDAYS, weekdayOf, type ClubEvent, type FounderSettings, type PrivateItem, type SharedItem } from "@/lib/founder";

/** Rules for the Founder's Office: the owner's real day, what is wrong with it, and how a thought is sorted. No AI here, so all of it is instant and free. */

/* ------------------------------------------------------------ the day */
export type Life = "office" | "content" | "training" | "protected" | "personal";
export type DayKind = "teaching" | "client" | "attending" | "shift" | "event" | "shared" | Life;
export type ScheduleRow = { id: string; source: "teaching" | "client" | "attending" | "shift"; title: string; who: string | null; day: string; start_min: number; end_min: number; booked: number | null; spots: number | null; place: string | null; finished: boolean; link: string | null };
/** One thing in the owner's day. `fixed` came from the club's records, so it is changed there and never here. */
export type Entry = { id: string; kind: DayKind; title: string; who: string | null; day: string; start: number | null; end: number; booked: number | null; spots: number | null; place: string | null; done: boolean; link: string | null; fixed: boolean; item?: PrivateItem; shared?: SharedItem; event?: string };
export const KINDS: Record<DayKind, { name: string; group: "club" | "office" | "content" | "own" | "event" }> = {
  teaching: { name: "Teaching", group: "club" }, client: { name: "Client", group: "club" }, shift: { name: "On shift", group: "club" },
  attending: { name: "For you", group: "own" }, training: { name: "Your training", group: "own" }, protected: { name: "Protected", group: "own" }, personal: { name: "Personal", group: "own" },
  office: { name: "Office", group: "office" }, shared: { name: "With your assistant", group: "office" }, content: { name: "Content", group: "content" }, event: { name: "Event", group: "event" },
};
export const LIVES: { key: Life; label: string }[] = [
  { key: "office", label: "Office work or a meeting" }, { key: "content", label: "Making content" }, { key: "training", label: "My own training or recovery" }, { key: "protected", label: "Protected time" }, { key: "personal", label: "Personal" },
];
export function entries(schedule: ScheduleRow[], mine: PrivateItem[], shared: SharedItem[], events: ClubEvent[]): Entry[] {
  const none = { who: null, booked: null, spots: null, place: null, done: false, link: null, fixed: false };
  return [
    ...schedule.map((s): Entry => ({ id: s.id, kind: s.source, title: s.title, who: s.who, day: s.day, start: s.start_min, end: Math.max(s.end_min, s.start_min + 5), booked: s.booked, spots: s.spots, place: s.place, done: s.finished, link: s.link, fixed: true })),
    ...mine.filter((x) => x.kind === "task" && x.item_date).map((x): Entry => { const at = toMinutes(x.start_time); return { ...none, id: `mine:${x.id}`, kind: x.life ?? "office", title: x.title, day: x.item_date!, start: at, end: (at ?? 0) + (x.minutes ?? 30), done: !!x.done_at, item: x }; }),
    ...shared.filter((x) => x.kind === "task" && x.assigned === "owner" && x.item_date).map((x): Entry => { const at = toMinutes(x.start_time); return { ...none, id: `shared:${x.id}`, kind: "shared", title: x.title, day: x.item_date!, start: at, end: (at ?? 0) + (x.minutes ?? 30), done: !!x.done_at, shared: x }; }),
    ...events.map((e): Entry => ({ ...none, id: e.key, kind: "event", title: e.title, day: e.date, start: e.start, end: (e.start ?? 0) + e.minutes, place: e.place, link: e.link, fixed: e.source !== "own", event: e.key })),
  ].sort((a, b) => a.day.localeCompare(b.day) || (a.start ?? -1) - (b.start ?? -1) || a.end - b.end);
}
/** Work counts toward the load. Rest, protected time and being a client yourself do not. */
export const isWork = (e: Entry) => !["protected", "personal", "training", "attending"].includes(e.kind);
/** Events are on at the club; they fill the owner's time only when the owner put them there, so they never count as a clash. */
const takes = (e: Entry) => e.start != null && !e.done && e.kind !== "event";
export type Rules = Pick<FounderSettings, "day_start" | "day_end" | "buffer_minutes" | "max_run_minutes" | "max_work_minutes">;
export const DEFAULT_RULES: Rules = { day_start: "06:30", day_end: "18:00", buffer_minutes: 15, max_run_minutes: 180, max_work_minutes: 480 };
export const rulesFrom = (s: Partial<Rules> | null | undefined): Rules => ({ day_start: s?.day_start ?? DEFAULT_RULES.day_start, day_end: s?.day_end ?? DEFAULT_RULES.day_end, buffer_minutes: s?.buffer_minutes ?? DEFAULT_RULES.buffer_minutes, max_run_minutes: s?.max_run_minutes ?? DEFAULT_RULES.max_run_minutes, max_work_minutes: s?.max_work_minutes ?? DEFAULT_RULES.max_work_minutes });

const merged = (l: { start: number; end: number }[]) => { const out: { start: number; end: number }[] = []; for (const x of [...l].sort((a, b) => a.start - b.start)) { const p = out[out.length - 1]; if (p && x.start <= p.end) p.end = Math.max(p.end, x.end); else out.push({ start: x.start, end: x.end }); } return out; };
const length = (l: { start: number; end: number }[]) => merged(l).reduce((n, x) => n + x.end - x.start, 0);
export const hours = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`);
/** Time with nothing in it. It is shown as open and never filled for the owner. */
export function openings(day: Entry[], rules: Rules, from = 0) {
  const a = Math.max(toMinutes(rules.day_start)!, from), b = toMinutes(rules.day_end)!, out: { start: number; end: number }[] = [];
  let at = a;
  for (const x of merged(day.filter(takes).map((e) => ({ start: e.start!, end: e.end })))) { if (x.start - at >= 30 && at < b) out.push({ start: at, end: Math.min(x.start, b) }); at = Math.max(at, x.end); }
  if (b - at >= 30) out.push({ start: at, end: b });
  return out.filter((x) => x.end - x.start >= 30);
}
export type Fix = { label: string; id: string; start?: number; day?: string; give?: boolean };
export type Notice = { key: string; tone: "clash" | "tight" | "load"; title: string; why: string; ids: string[]; fixes: Fix[] };
/** The nearest free place for something the owner put there themself: later the same day, then earlier, then the next working days. */
export function roomFor(e: Entry, all: Entry[], rules: Rules, now: { date: string; minutes: number }, solves: (at: number, day: string) => boolean = () => true) {
  const need = e.end - (e.start ?? 0), gap = rules.buffer_minutes;
  for (let i = 0; i < 7; i++) {
    const day = addDays(e.day, i), list = all.filter((x) => x.day === day && x.id !== e.id), found: number[] = [];
    for (const o of openings(list, rules, day === now.date ? Math.ceil((now.minutes + 15) / 15) * 15 : 0)) {
      const before = list.some((x) => takes(x) && x.end === o.start), after = list.some((x) => takes(x) && x.start === o.end);
      const at = Math.ceil((o.start + (before ? gap : 0)) / 15) * 15;
      if (at + need + (after ? gap : 0) <= o.end && (i || at !== e.start) && solves(at, day)) found.push(at);
    }
    if (found.length) return { day, start: i ? found[0] : found.find((x) => x >= (e.start ?? 0)) ?? found[found.length - 1] };
  }
  return null;
}
/** What is wrong with one day, each with something the owner can press. Club bookings are never moved from here. */
export function notices(day: string, all: Entry[], rules: Rules, now: { date: string; minutes: number }): Notice[] {
  const l = all.filter((e) => e.day === day && takes(e)), out: Notice[] = [], move = (e: Entry, solves?: (at: number, day: string) => boolean): Fix[] => {
    if (e.fixed || (!e.item && !e.shared)) return [];
    const r = roomFor(e, all, rules, now, solves);
    return [...(r ? [{ label: `Move “${e.title}” to ${r.day === e.day ? "" : `${dayWord(r.day, now.date)} at `}${clock(r.start)}`, id: e.id, start: r.start, day: r.day }] : []), ...(e.item && ["office", "content"].includes(e.kind) ? [{ label: `Give “${e.title}” to my assistant`, id: e.id, give: true }] : [])];
  };
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    const a = l[i], b = l[j];
    if (b.start! < a.end) out.push({ key: `clash:${a.id}:${b.id}`, tone: "clash", title: `${a.title} and ${b.title} overlap`, why: a.kind === "protected" || b.kind === "protected" ? "One of these is time you protected." : `${clock(b.start!)} to ${clock(Math.min(a.end, b.end))}. You can’t be in both.`, ids: [a.id, b.id], fixes: [...move(b), ...move(a)].slice(0, 3) });
  }
  const work = l.filter(isWork).filter((e) => !out.some((o) => o.ids.includes(e.id)));
  for (let i = 1; i < work.length; i++) {
    const a = work[i - 1], b = work[i], gap = b.start! - a.end;
    // Two club bookings side by side is how the club runs. It is only worth saying when one of them can move.
    if (gap >= 0 && gap < rules.buffer_minutes && (!a.fixed || !b.fixed)) out.push({ key: `tight:${a.id}:${b.id}`, tone: "tight", title: `${gap ? `Only ${gap} minutes` : "No break"} between ${a.title} and ${b.title}`, why: `You asked for ${rules.buffer_minutes} minutes to change over.`, ids: [a.id, b.id], fixes: [...move(b), ...move(a)].slice(0, 2) });
  }
  const runs: Entry[][] = [];
  for (const e of l.filter(isWork)) { const p = runs[runs.length - 1]; if (p && e.start! - Math.max(...p.map((x) => x.end)) < 20) p.push(e); else runs.push([e]); }
  for (const r of runs) { const s = r[0].start!, e = Math.max(...r.map((x) => x.end)); if (e - s > rules.max_run_minutes) out.push({ key: `run:${day}:${s}`, tone: "load", title: `${hours(e - s)} without a real break`, why: `${clock(s)} to ${clock(e)}, across ${plural(r.length, "commitment")}.`, ids: r.map((x) => x.id), fixes: r.filter((x) => !x.fixed).flatMap((x) => { const rest = r.filter((y) => y !== x), a = Math.min(...rest.map((y) => y.start!)), z = Math.max(...rest.map((y) => y.end)); return move(x, (at, d) => d !== day || at >= z + 20 || at + x.end - x.start! <= a - 20); }).slice(0, 2) }); }
  const total = length(l.filter(isWork).map((e) => ({ start: e.start!, end: e.end })));
  if (total > rules.max_work_minutes) out.push({ key: `load:${day}`, tone: "load", title: `${hours(total)} of work is booked`, why: `Your limit for a day is ${hours(rules.max_work_minutes)}.`, ids: l.map((x) => x.id), fixes: l.filter((x) => x.item && x.kind === "office").slice(-1).flatMap((x) => move(x, (_, d) => d !== day)) });
  return out;
}
export const workMinutes = (day: Entry[]) => length(day.filter((e) => takes(e) && isWork(e)).map((e) => ({ start: e.start!, end: e.end })));
/** Side-by-side columns for anything that overlaps, so nothing hides behind something else. */
export function columns(day: Entry[]) {
  const out: { e: Entry; col: number; of: number }[] = []; let group: { e: Entry; col: number }[] = [], end = -1;
  const flush = () => { const of = Math.max(1, ...group.map((g) => g.col + 1)); out.push(...group.map((g) => ({ ...g, of }))); group = []; };
  for (const e of day.filter((x) => x.start != null)) {
    if (e.start! >= end) { flush(); end = -1; }
    const used = group.filter((g) => g.e.end > e.start!).map((g) => g.col); let col = 0; while (used.includes(col)) col++;
    group.push({ e, col }); end = Math.max(end, e.end);
  }
  flush();
  return out;
}
/** The day in one plain sentence. */
export function daySentence(day: Entry[], rules: Rules) {
  const l = day.filter((e) => e.start != null && !e.done), teach = l.filter((e) => e.kind === "teaching").length, pt = l.filter((e) => e.kind === "client").length, rest = l.filter((e) => ["protected", "training"].includes(e.kind)).length, w = workMinutes(day);
  if (!l.length) return "Nothing is booked. This day is yours.";
  const parts = [teach && plural(teach, "class to teach", "classes to teach"), pt && plural(pt, "client"), l.length - teach - pt - rest > 0 && plural(l.length - teach - pt - rest, "other thing")].filter(Boolean) as string[];
  const s = parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
  return `${s ? `${s[0].toUpperCase()}${s.slice(1)}` : "Time for you"}. ${w ? `${hours(w)} of work${w > rules.max_work_minutes ? ", over your limit" : ""}` : "No work booked"}${rest ? `, and ${plural(rest, "block")} kept for you` : ""}.`;
}

/* ------------------------------------------------------------ the figures */
export type FigureDay = { day: string; booked: number; places: number; spa: number; cafe: number; money_cents: number; training: number; visits: number };
export type Figures = { through: string; read_at: string; money_read_at: string | null; days: FigureDay[] };
export type MetricKey = "classes" | "spa" | "cafe" | "money" | "training" | "visits";
export const METRICS: Record<MetricKey, { name: string; from: string; link: string; one: (d: FigureDay) => number | null; total: (l: FigureDay[]) => number | null; say: (n: number) => string }> = {
  classes: { name: "Class places filled", from: "Class schedule", link: "/admin/class-schedules", one: (d) => (d.places ? Math.round((100 * d.booked) / d.places) : null), total: (l) => { const p = l.reduce((n, d) => n + d.places, 0); return p ? Math.round((100 * l.reduce((n, d) => n + d.booked, 0)) / p) : null; }, say: (n) => `${n}%` },
  spa: { name: "Spa appointments", from: "Spa bookings", link: "/admin/appointments", one: (d) => d.spa, total: (l) => l.reduce((n, d) => n + d.spa, 0), say: (n) => n.toLocaleString("en-US") },
  cafe: { name: "Café orders", from: "Café orders", link: "/admin/cafe", one: (d) => d.cafe, total: (l) => l.reduce((n, d) => n + d.cafe, 0), say: (n) => n.toLocaleString("en-US") },
  money: { name: "Money earned", from: "Sales records, without tax, card fees, tips or gift card sales", link: "/admin/reports", one: (d) => Math.round(d.money_cents / 100), total: (l) => Math.round(l.reduce((n, d) => n + d.money_cents, 0) / 100), say: (n) => `$${n.toLocaleString("en-US")}` },
  training: { name: "Training sessions", from: "Training schedule", link: "/admin/pt/schedule", one: (d) => d.training, total: (l) => l.reduce((n, d) => n + d.training, 0), say: (n) => n.toLocaleString("en-US") },
  visits: { name: "Member check-ins", from: "Front desk check-ins", link: "/admin/check-in-history", one: (d) => d.visits, total: (l) => l.reduce((n, d) => n + d.visits, 0), say: (n) => n.toLocaleString("en-US") },
};
/** The last `n` days against the same number before them. Null when there is nothing fair to compare. */
export function compare(k: MetricKey, days: FigureDay[], n: number) {
  const now = days.slice(-n), before = days.slice(-2 * n, -n), a = METRICS[k].total(now), b = before.length === n ? METRICS[k].total(before) : null;
  if (a == null || !b) return { now: a, change: null };
  return { now: a, change: k === "classes" ? a - b : Math.round((100 * (a - b)) / b) };
}

/* ------------------------------------------------------------ thoughts */
export type Pile = "now" | "assistant" | "personal" | "idea" | "agent" | "decide";
export type Part = { id: string; thought_id: string; words: string; goes_to: "private" | "assistant" | "agent"; agent: string | null; pile: Pile; item_date: string | null; day_words: string | null; hold: boolean; why: string | null; state: "open" | "routed" | "archived"; routed_table: "mine" | "shared" | "run" | "campaign" | null; routed_id: string | null; earlier: { words: string; at: string }[]; sort_order: number; created_at: string };
export type NewPart = Pick<Part, "words" | "goes_to" | "agent" | "pile" | "item_date" | "day_words" | "hold" | "why">;
export const PILES: { key: Pile; name: string; about: string }[] = [
  { key: "now", name: "Has a day", about: "These have a day you named." }, { key: "assistant", name: "For your assistant", about: "Nothing is shared until you press it." },
  { key: "decide", name: "Yours to decide", about: "Questions, and things you said to hold." }, { key: "agent", name: "For an agent", about: "Each one uses one AI job when you send it." },
  { key: "personal", name: "Private to you", about: "Never shared, never sent to an agent." }, { key: "idea", name: "Ideas for later", about: "Kept safe until you want them." },
];
const START = "remind me|i need to|i have to|i want to|i should|we need to|we should|we have to|don[’']?t (?:let|forget)|do not (?:let|forget|send|tell|post|call|email|book|charge)|don[’']t (?:send|tell|post|call|email|book|charge)|hold off|ask|tell|have my assistant|get my assistant|call|email|text|order|buy|book|schedule|send|check|look into|find out|figure out|write|draft|plan|print|pick up|pay|maybe|what if|i feel|i[’']m feeling|i am feeling";
const SPLIT = new RegExp(`(?:[.!?]+\\s+|\\n+|;\\s*|,?\\s+(?:and\\s+)?(?:also|oh and|then also|and then|another thing|next thing)[,\\s]+|,?\\s+and\\s+(?=(?:${START})\\b)|,\\s+(?=(?:${START})\\b)|\\s+(?=(?:remind me to|i need to|we need to|i have to|i also need|don[’']t forget|i feel like|do not send|don[’']t send|do not tell|don[’']t tell)\\b))`, "gi");
/** Cuts one long thought into the separate things in it. Works on dictation with no punctuation. */
export function splitThought(text: string): string[] {
  const raw = text.replace(/[ \t]+/g, " ").split(SPLIT).map((x) => x?.trim().replace(/^(?:and|also|so|um+|uh+|oh|then|okay|ok)[,\s]+/i, "").replace(/[,;\s]+$/, "")).filter((x): x is string => !!x && x.length > 1 && !/^(?:and|also|so|um+|uh+|oh|then|okay|ok|but|well)$/i.test(x));
  const out: string[] = [];
  for (const x of raw) {
    const p = out[out.length - 1];
    // "until I read it" and "because..." belong to what came before them.
    if (p && (/^(until|unless|because|since|but only|except|before i|once i|so (that|they|we|it))\b/i.test(x) || (x.split(" ").length < 3 && !/^(call|email|text|order|buy|book|pay|print)\b/i.test(x)))) out[out.length - 1] = `${p}, ${x}`;
    else out.push(x);
  }
  return out.map((x) => x[0].toUpperCase() + x.slice(1)).slice(0, 40);
}
const DAY = "(?:sun|mon|tues|wednes|thurs|fri|satur)day", MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
/** A day the words name as when to do it. "Last Tuesday" or "Saturday's class is full" is background, so it never becomes a date. "May" is a month only beside a number. */
export function readDay(text: string, today: string): { date: string | null; words: string | null } {
  const t = ` ${text.toLowerCase().replace(/[’']/g, "'")} `, next = (name: string) => { const i = WEEKDAYS.findIndex((w) => w.toLowerCase() === name); return addDays(today, (i - weekdayOf(today) + 7) % 7 || 7); };
  const about = t.match(new RegExp(`\\b(?:last |this past )${DAY}\\b|\\b${DAY}(?:'s)?(?= (?:was|were|is|has|had|felt|class|night|crowd))|\\byesterday\\b|\\blast (?:week|month|night)\\b`))?.[0]?.trim() ?? null;
  const clean = about ? t.replace(about, " ") : t;
  const due = clean.match(new RegExp(`\\b(by|before|due|on|this|next|for)?\\s*(${DAY}|today|tonight|tomorrow)\\b(?!')`));
  if (due) { const w = due[2], date = w === "today" || w === "tonight" ? today : w === "tomorrow" ? addDays(today, 1) : next(w); return { date: due[1] === "next" && daysUntil(date, today) < 7 && weekdayOf(date) > weekdayOf(today) ? addDays(date, 7) : date, words: due[0].trim() }; }
  const m = clean.match(new RegExp(`\\b(${MONTHS.join("|")}|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\\.? (\\d{1,2})(?:st|nd|rd|th)?\\b`));
  if (m && Number(m[2]) >= 1 && Number(m[2]) <= 31) {
    const mo = MONTHS.findIndex((x) => x.startsWith(m[1].slice(0, 3))), y = Number(today.slice(0, 4)), make = (yr: number) => `${yr}-${String(mo + 1).padStart(2, "0")}-${m[2].padStart(2, "0")}`, d = make(y) < today ? make(y + 1) : make(y);
    if (new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d) return { date: d, words: m[0].trim() };
  }
  if (/\b(end of (the )?week)\b/.test(clean)) return { date: weekdayOf(today) === 5 ? today : next("friday"), words: "end of the week" };
  return { date: null, words: about };
}
const HOLD = /\b(do not|don[’']?t|never|hold off|hold on|not yet|wait (?:to|until|before|on)|stop)\b(?! forget| let me forget)/i;
const FEELING = /\bi (?:feel|felt|am feeling|miss|hate|resent|wish i|am so|am just|can[’']?t stop|keep thinking about (?:my|how i))\b|\bi[’']?m (?:feeling|so |just |tired|exhausted|scared|worried|overwhelmed|proud|sad|lonely|burn(?:ed|t))|\bdisappoint(?:ing|ed)|\b(?:therapy|therapist|marriage|journal)\b/i;
const HOME = /\bmy (?:mom|mother|dad|father|husband|wife|partner|kids?|son|daughter|sister|brother|family|doctor|dentist|body|health|sleep|birthday|house|own workout|workout)\b/i;
const SECRET = /\b(?:do not|don[’']?t) (?:tell|let|share|mention)\b.*\b(?:her|him|them|anyone|anybody|the team|staff|my assistant|know|about)\b|\bbetween us\b|\bkeep (?:this|it) (?:private|quiet)\b|\bprivate(?:ly)?:/i;
const QUESTION = /\?\s*$|^(?:should (?:i|we)|do (?:i|we)|is it worth|which|whether)\b|\b(?:not sure (?:if|whether)|i can[’']t decide|need to decide|decide (?:if|whether|on|about|between))\b/i;
const IDEA = /^(?:maybe|what if|idea|i want (?:an?|some|more)|i(?:’|'|)d love (?:an?|some)|someday|one day|imagine|it would be (?:nice|fun|cool))\b|\b(?:could we ever|what if we|down the road|some day|an idea)\b/i;
const HELPER = /\b(?:my assistant|(?:ask|tell|have|get) (?:her|them|him))\b/i;
const ERRAND = /^(?:remind me to |i need to |we need to |i have to |i should |we should |can (?:you|someone) |please )?(?:call|order|reorder|buy|book|schedule|reschedule|print|pick up|drop off|email|text|send|confirm|cancel|find a|get a quote|set up|return|ship|reply|respond)\b/i;
const ASK = /^(?:remind me to |i need to |we need to |i have to |i should |we should |please |can you )?(?:look into|find out|figure out|check (?:why|if|on|whether|how)|compare|analy[sz]e|research|draft|write|brainstorm|come up with|look at)\b|^why\b/i;
/** Which agent knows about this, by the words in it. */
export const TOPICS: [RegExp, string][] = [
  [/\b(?:payroll|payday|hours|clock(?:ed)?|revenue|money|profit|expenses?|budget|tax)\b/i, "finance"], [/\b(?:spa|aella|massage|facials?|therapists?|wraps?)\b/i, "spa"],
  [/\b(?:class(?:es)?|schedule|reformer|cycling|mat|waitlist|instructors?|trainers?|pilates)\b/i, "programming"], [/\b(?:storm durant|my brand|podcast|speaking|my videos?)\b/i, "brand"],
  [/\b(?:post|reels?|instagram|captions?|campaign|newsletter|marketing|film|promo)\b/i, "marketing"], [/\b(?:events?|book club|society|party|author)\b/i, "events"],
  [/\b(?:members?|freeze|cancell?ation|applications?|retention)\b/i, "members"], [/\b(?:caf[eé]|smoothies?|inventory|staff|front desk|supplies|cleaning|towels)\b/i, "operations"],
];
export const topicOf = (t: string) => TOPICS.find(([re]) => re.test(t))?.[1] ?? null;
/** Where one piece belongs, and why. Anything private or on hold stays with the owner, whatever else it mentions. */
export function sortPart(words: string, today: string): NewPart {
  const { date, words: dayWords } = readDay(words, today), base = { words, item_date: null as string | null, day_words: dayWords, agent: null as string | null, hold: false };
  if (SECRET.test(words)) return { ...base, goes_to: "private", pile: "personal", hold: true, why: "You said to keep this quiet." };
  if (FEELING.test(words)) return { ...base, goes_to: "private", pile: "personal", why: "This is about how you feel, so it stays with you." };
  if (HOLD.test(words)) return { ...base, goes_to: "private", pile: "decide", hold: true, why: "You said not to do this, so nothing will be done with it." };
  if (HOME.test(words)) return { ...base, goes_to: "private", item_date: date, pile: date ? "now" : "personal", why: "This is about your own life." };
  if (HELPER.test(words)) return { ...base, goes_to: "assistant", item_date: date, pile: "assistant", why: "You named your assistant." };
  const act = asTask(words);
  if (QUESTION.test(words) && !ASK.test(act)) return { ...base, goes_to: "private", agent: topicOf(words), pile: "decide", why: "This is a question for you to settle." };
  if (IDEA.test(words)) return { ...base, goes_to: "private", agent: topicOf(words), pile: "idea", why: "It sounds like an idea, not a task." };
  if (ASK.test(act) && topicOf(words)) return { ...base, goes_to: "agent", agent: topicOf(words), item_date: date, pile: "agent", why: "This needs looking into first." };
  if (ERRAND.test(act)) return { ...base, goes_to: "assistant", item_date: date, pile: "assistant", why: "Your assistant could do this." };
  return { ...base, goes_to: "private", agent: topicOf(words), item_date: date, pile: date ? "now" : "decide", why: date ? "You named a day." : "I wasn’t sure where this goes, so it is yours to place." };
}
/** Whatever a second reading says, anything private or on hold stays with the owner. */
export const keepSafe = (p: NewPart, today: string): NewPart => { const s = sortPart(p.words, today); return s.hold || s.pile === "personal" ? { ...p, goes_to: "private", agent: null, pile: s.pile, hold: s.hold || p.hold, item_date: s.hold ? null : p.item_date, why: s.why } : p; };
export const sortThought = (text: string, today: string) => splitThought(text).map((w) => sortPart(w, today));
/** Takes the "remind me to" off, so what lands on a list reads like a task. */
export const asTask = (w: string) => { const t = w.replace(/^(?:please |can you )?(?:remind me to|i need to|i have to|i want to|i should|we need to|we should|we have to|don[’']?t forget to|(?:ask|tell|have|get) (?:my assistant|her|him|them) to|(?:have|get) (?:my assistant|her|him|them))\s+/i, "").trim(); return t ? t[0].toUpperCase() + t.slice(1) : w; };

const STOP = new Set("the a an to for of and or on in at my i we is are be it this that with about need remind me please by before".split(" "));
const keyWords = (t: string) => new Set(t.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)).map((w) => w.replace(/(?:ing|ed|s)$/, "")));
/** Something already open that says the same thing, so it isn't added twice. */
export function alreadyHave<T extends { id: string; title: string; done_at: string | null }>(words: string, list: T[]): T | null {
  const a = keyWords(words);
  if (a.size < 2) return null;
  return list.find((x) => { if (x.done_at) return false; const b = keyWords(x.title), both = [...a].filter((w) => b.has(w)).length; return both >= 2 && both / Math.min(a.size, b.size) >= 0.75; }) ?? null;
}

/* ------------------------------------------------------------ shared work */
export type SharedStage = "shared" | "accepted" | "working" | "blocked" | "review" | "returned" | "done";
export const STAGE_NAME: Record<SharedStage, string> = { shared: "Not opened yet", accepted: "Accepted", working: "Working on it", blocked: "Stuck", review: "Ready for you to look at", returned: "Sent back", done: "Done" };
export const ACCESS_NAME = { own: "Do it", reply: "Read and reply only", time: "Read and suggest a time" } as const;

/* ------------------------------------------------------------ cases */
export type Fact = { what: string; found: string; from: string };
export type Choice = { key: string; name: string; words: string };
export type FounderCase = { id: string; key: string; finder: string; agent: string; title: string; summary: string; evidence: Fact[]; unknowns: string[]; options: Choice[]; proposal: string; on_yes: { do: string; title?: string; by?: string; link?: string; item?: string }; if_silent: string | null; version: number; rank: number; state: "ready" | "later" | "declined" | "approved" | "following" | "verified" | "gone"; later_until: string | null; result: string | null; checked_at: string; created_at: string; updated_at: string };
export const FINDERS: Record<string, string> = { "class-full": "Full classes with people waiting", "class-quiet": "Classes that stay quiet", clock: "Missing clock-outs", "shift-open": "Shifts with nobody on them", "cafe-dip": "Slow weeks at the café", "handoff-late": "Shared work that stalls" };

/* ------------------------------------------------------------ campaigns */
export const CHANNELS = { instagram: "Instagram post", story: "Story", reel: "Reel", email: "Email", text: "Text message", website: "Website words", print: "Print", video: "Video" } as const;
export type Channel = keyof typeof CHANNELS;
export type Plan = { id: string; brand: "club" | "durant"; name: string; brief: string; audience: string; goal: string; starts_on: string | null; ends_on: string | null; paused: boolean; archived_at: string | null; created_at: string };
export type PlanPiece = { id: string; plan_id: string; channel: Channel; title: string; words: string; picture: string; day: string | null; version: number; approved_version: number | null; approved_at: string | null; done_at: string | null; studio_id: string | null; result: string | null; removed_at?: string | null; created_at: string };
export type PieceState = "empty" | "draft" | "approved" | "studio" | "out";
export const pieceState = (p: PlanPiece): PieceState => (p.done_at ? "out" : p.studio_id && p.approved_version === p.version ? "studio" : p.approved_version === p.version ? "approved" : p.words.trim() ? "draft" : "empty");
export const PIECE_STATE: Record<PieceState, string> = { empty: "Not written", draft: "Waiting for your yes", approved: "Approved", studio: "In Campaign Studio", out: "Out" };
/** The rule set that checks a channel's words. */
export const kindOf = (c: Channel) => (c === "email" ? "email" : c === "text" ? "text" : c === "reel" || c === "video" ? "video" : "post") as "email" | "text" | "video" | "post";
