import {
  addDays, clock, dayWord, daysUntil, detroitParts, eventFigures, eventState, filmNext, isLate, isOpen, monthDay, myTasks, payrollState, plural, slipped, suggestions, targetPace, undated, WEEKDAYS, withRay, longDay, shortDay,
  type ClubEvent, type EventNumbers, type FounderData, type Side,
} from "@/lib/founder";
import { marketingJobs, marketingName, marketingNow, MARKETING_TEAM, resultLines, type CampaignResult, type MarketingJob, type MarketingKey } from "@/lib/founderMarketing";
import type { Handoff, Kind } from "../../supabase/functions/founder-agent/marketing";
import { SOURCES, sourcesFor, type Looked } from "../../supabase/functions/founder-agent/rules";

/** The team on the Founder dashboard: who they are, what each can see, what it says right now and the work it offers to do. */
export type AgentKey = "chief" | "events" | "marketing" | "brand" | "members" | "operations" | "programming" | "spa" | "finance" | MarketingKey;
/** Null means it could not be read, which is never the same as none. */
export type Waiting = { payments: number | null; spa: number | null; memberships: number | null; privateEvents: number | null; duties: number | null };
export type DayMark = { id: string; start: number; end: number; title: string; detail: string; booked?: number; spots?: number };
export type ClubDay = { classes: DayMark[] | null; spa: DayMark[] | null; training: DayMark[] | null; checkedIn: number | null; week: { date: string; booked: number; spots: number; classes: number }[] | null };
export type AgentView = { side: Side; data: FounderData; numbers: Record<string, EventNumbers>; waiting: Waiting | null; club: ClubDay; campaigns?: CampaignResult[] | null };
export type AgentTask = { title: string; date: string | null; time: string | null; who: "me" | "other"; event: string | null };
export type AgentRun = { id: string; agent: AgentKey; ask: string; status: "working" | "ready" | "failed"; result: { say: string; drafts: { title: string; text: string; kind?: Kind; flags?: string[] }[]; tasks: AgentTask[]; handoffs?: Handoff[]; looked?: Looked[] } | null; problem: string | null; taken: number[]; seen_at: string | null; created_at: string };

export const AGENTS: { key: AgentKey; name: string; does: string; ownerOnly?: boolean }[] = [
  { key: "chief", name: "Chief of staff", does: "Looks across everything and plans what matters" },
  { key: "programming", name: "Classes and training", does: "Watches which classes fill, which stay quiet and who is waiting", ownerOnly: true },
  { key: "members", name: "Member care", does: "Writes replies to people waiting on the club", ownerOnly: true },
  { key: "spa", name: "Spa Aella", does: "Watches how full the spa is and how guests are looked after", ownerOnly: true },
  { key: "finance", name: "Money and payroll", does: "Reads what each part earned and keeps payroll dates in view", ownerOnly: true },
  { key: "operations", name: "Operations and café", does: "Watches duties, shifts and the café", ownerOnly: true },
  { key: "events", name: "Events", does: "Plans every evening from idea to thank-you" },
  { key: "marketing", name: "Marketing", does: "Takes one goal and gives eleven specialists their part" },
  { key: "brand", name: "Personal brand", does: "Scripts, hooks and filming plans for you", ownerOnly: true },
];
/** Every agent, by the part of the business they look after. A new agent needs a line here, in the service's rules and in the founder_agents table. */
export const DEPARTMENTS: { name: string; agents: AgentKey[] }[] = [
  { name: "Your office", agents: ["chief"] }, { name: "The club", agents: ["programming", "members", "spa", "finance", "operations", "events"] },
  { name: "Marketing", agents: MARKETING_TEAM.map((a) => a.key) }, { name: "You", agents: ["brand"] },
];
const SOURCE: Record<string, string> = { schedule: "your week, as times only", classes: "the class schedule", quiet_classes: "how full classes were", waitlists: "waitlists, as counts", spa: "spa visits, as counts", shifts: "open shifts", money: "money earned by area", cafe: "café orders", events: "club events", cases: "decisions already raised" };
export const sourceName = (k: string) => SOURCE[k] ?? k;
export { SOURCES, sourcesFor };
export const teamFor = (side: Side) => AGENTS.filter((a) => side === "owner" || !a.ownerOnly);
export const agentName = (k: AgentKey) => marketingName(k) ?? AGENTS.find((a) => a.key === k)?.name ?? "Chief of staff";
export const inMarketing = (k: string): k is MarketingKey => MARKETING_TEAM.some((a) => a.key === k);
/** Which agent a suggestion on Today belongs to. */
export const agentForSuggestion = (key: string): AgentKey => (/^(start|event)-/.test(key) ? "events" : /^pay-|^payday$/.test(key) ? "finance" : /^classes-/.test(key) ? "programming" : /^(film|launch)-/.test(key) ? "brand" : "chief");

const upcoming = (v: AgentView) => v.data.events.filter((e) => e.date >= v.data.now.date);
/** Client names never leave the page: private events lose their titles, and emails and phone numbers are blanked. */
export function withoutNames(s: string, events: ClubEvent[]) {
  for (const e of events) if (e.source === "private" && e.title.trim().length > 2) s = s.split(e.title).join("Private event");
  return s.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]").replace(/(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g, "[phone]");
}
const label = (e: ClubEvent) => (e.source === "private" ? "the private event" : e.title);
const figures = (v: AgentView, e: ClubEvent) => (v.numbers[e.key] ? eventFigures(e, v.numbers[e.key]).map((x) => `${x.n} ${x.label}`) : []);
const waitingList = (w: Waiting) => ([[w.payments, "failed payment"], [w.memberships, "membership request"], [w.spa, "spa request"], [w.privateEvents, "private event request"]] as [number | null, string][]).filter((x): x is [number, string] => !!x[0]).map(([n, t]) => plural(n, t));
const and = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`);
/** Events that still have places to fill, soonest first. */
export const toFill = (v: AgentView) => upcoming(v).filter((e) => e.source === "club").map((e) => { const n = v.numbers[e.key], taken = n?.going ?? n?.sold; return { e, left: e.places && taken != null ? e.places - taken : null }; }).filter((x) => x.left == null || x.left > 0);

export type AgentNow = { line: string; needs: boolean };
/** One true sentence about each agent's area, worked out on the page from live records. This never uses AI. */
export function agentNow(k: AgentKey, v: AgentView): AgentNow {
  const { data, waiting: w, club } = v, today = data.now.date, next = upcoming(v)[0];
  if (k === "chief") {
    if (v.side === "assistant") { const l = withRay(data.shared), late = l.filter((x) => isLate(x, today)).length; return l.length ? { line: `${plural(l.length, "task")} open on your list${late ? `, ${late} late` : ""}.`, needs: late > 0 } : { line: "Your list is clear.", needs: false }; }
    const l = suggestions(data);
    return l.length ? { line: l.length === 1 ? "One thing is waiting on you." : `${l.length} things are waiting on you. I put them in order.`, needs: l[0].rank >= 84 } : { line: "Nothing is waiting on you.", needs: false };
  }
  if (k === "events") {
    if (!next) return { line: "No events are coming up. I can help you plan one.", needs: false };
    const s = eventState(data.shared, next, today), fig = figures(v, next).slice(0, 2);
    return { line: `${next.title} is ${dayWord(next.date, today)}. ${fig.length ? `${fig.join(", ")}.` : s.steps.length ? `${s.done} of ${s.steps.length} steps done.` : "It has no list yet."}`, needs: s.urgent.length > 0 || s.late.length > 0 || (s.days <= 7 && !s.steps.length) };
  }
  if (inMarketing(k)) return marketingNow(k, today, toFill(v)[0], v.campaigns);
  if (k === "brand") {
    const ideas = data.mine.filter((x) => x.kind === "brand_idea"), film = ideas.filter((x) => x.stage === "picked").length, left = ideas.filter((x) => x.stage === "idea").length;
    if (!ideas.length) return { line: "Paste your brand plan into My brand and I can start writing scripts.", needs: false };
    return { line: film ? `${plural(film, "video")} picked to film, ${plural(left, "idea")} behind ${film === 1 ? "it" : "them"}.` : `${plural(left, "idea")} saved. Nothing is picked to film yet.`, needs: false };
  }
  if (k === "members") {
    if (!w) return { line: "Checking who is waiting.", needs: false };
    const l = waitingList(w), n = w.payments + w.memberships + w.spa + w.privateEvents;
    return l.length ? { line: `${and(l)} ${n === 1 ? "is" : "are"} waiting.`, needs: true } : { line: "Nobody is waiting for an answer.", needs: false };
  }
  const c = club.classes, short = data.classesThrough != null && daysUntil(data.classesThrough, today) < 14;
  if (k === "programming") { const parts = [c && (c.length ? `${plural(c.length, "class", "classes")} today, ${c.reduce((n, x) => n + (x.booked ?? 0), 0)} booked.` : "No classes today."), short && `The schedule ends ${dayWord(data.classesThrough!, today)}.`].filter(Boolean); return { line: parts.join(" ") || "Watching the schedule.", needs: short }; }
  if (k === "spa") return { line: club.spa ? `${club.spa.length ? plural(club.spa.length, "appointment") : "No appointments"} today.${w?.spa ? ` ${plural(w.spa, "request")} waiting.` : ""}` : "Checking today’s appointments.", needs: !!w?.spa };
  if (k === "finance") { const p = data.payroll ? payrollState(data.payroll, data.settings, today).due : null; return p ? { line: `The pay period to ${monthDay(p.end)} is ${p.state === "open" ? "not approved yet" : p.state === "approved" ? "approved, not sent" : "sent"}.`, needs: p.state !== "sent" && p.end < today } : { line: "Ready to read what the club earned.", needs: false }; }
  return { line: w?.duties ? `${plural(w.duties, "duty", "duties")} overdue.` : w ? "No duties are overdue." : "Checking today’s duties.", needs: !!w?.duties };
}

/** The day in a sentence or two, for the greeting. */
export function dayInWords(v: AgentView) {
  const { club: c, data } = v, l = [c.classes?.length && plural(c.classes.length, "class", "classes"), c.spa?.length && plural(c.spa.length, "spa appointment"), c.training?.length && plural(c.training.length, "training session")].filter(Boolean) as string[], next = upcoming(v)[0];
  return `${l.length ? `${and(l)} at the club today.` : c.classes ? "A quiet day at the club." : "Here is your day."}${next ? ` ${next.title} is ${dayWord(next.date, data.now.date)}.` : ""}`;
}

/** Work each agent offers, built from what is really coming up. */
export function agentJobs(k: AgentKey, v: AgentView): MarketingJob[] {
  const { data, waiting: w } = v, owner = v.side === "owner", today = data.now.date, next = upcoming(v)[0], fill = toFill(v)[0]?.e ?? upcoming(v).find((e) => e.source === "club"), on = (e: ClubEvent) => `${label(e)} on ${longDay(e.date)}`;
  if (k === "chief") return owner ? [
    { label: "Plan my day", ask: "Plan my day. Put what matters most in order and give me times that fit around what is already booked." },
    { label: "What am I forgetting?", ask: "What am I forgetting or leaving too late over the next two weeks? Tell me the few that matter and what to do about each." },
    { label: "Plan my assistant’s week", ask: "Plan my assistant’s week from what is open and what is coming up. Give each task a day." },
  ] : [
    { label: "Plan my day", ask: "Plan my day from my list and what is coming up. Put it in order with times." },
    { label: "Write my update", ask: "Write a short end-of-day update for the owner: what is done, what is next and what I need from them." },
  ];
  if (k === "events") return [
    ...(next ? [
      { label: `Plan ${label(next)}`, ask: `Plan ${on(next)}. Give me the run of show for the evening and the steps still missing from the list.` },
      { label: "Write the reminder", ask: `Write a warm reminder for ${on(next)}: one short email and one text.` },
    ] : []),
    { label: "Dream up a new event", ask: "Suggest three event ideas for the club in the next two months that fit a premium members club. Pick the one you would do and say why." },
  ];
  if (k === "marketing") return [
    ...(fill ? [
      fill.round ? { label: `Fill ${fill.title}`, ask: `Help fill ${on(fill)}. It is for members only, so write to members who have not answered yet: one short email and one text. No public post.` }
        : { label: `Fill ${fill.title}`, ask: `Help fill ${on(fill)}. Write one Instagram caption, one story line and one short email.` },
      ...(fill.round ? [] : [{ label: "Write a video idea", ask: `Write one short video for ${on(fill)}: what to film shot by shot, the words on screen and the caption.` }]),
    ] : []),
    { label: "Plan this week’s posts", ask: "Plan this week’s club posts, one a day for five days, with a finished caption for each and what to photograph." },
    ...marketingJobs(k, today),
  ];
  if (inMarketing(k)) return marketingJobs(k, today, fill);
  if (k === "brand") {
    const idea = filmNext(data.mine, 1)[0];
    return [
      ...(idea ? [{ label: "Write my next script", ask: `Write a 45 to 60 second script for this idea: “${idea.title}”. Give me three opening hooks to choose from, then the script, then the caption.` }] : []),
      { label: "Plan a filming session", ask: "Plan one filming session from my saved ideas. Choose three that go well together, the order, and the first line of each." },
      { label: "Give me ten hooks", ask: "Give me ten opening lines for my personal brand, based on the ideas I have saved." },
    ];
  }
  if (k === "members") return [
    ...(w?.payments ? [{ label: "Write the payment note", ask: "Write a kind, private note to a member whose card did not go through: one email and one text. No blame, one clear next step." }] : []),
    ...(w?.memberships ? [{ label: "Answer a membership request", ask: "Write a reply to someone who asked about membership. Membership is by application. Invite them to take the next step." }] : []),
    ...(w?.spa ? [{ label: "Answer a spa request", ask: "Write a reply to someone who sent a spa request, with a space for the time we can offer." }] : []),
    ...(w?.privateEvents ? [{ label: "Answer a private event request", ask: "Write a reply to someone asking to hold a private event at the club, with the questions we need answered to give them a plan." }] : []),
    { label: "Welcome a new member", ask: "Write a personal welcome for a member who just joined, and three check-ins for their first month." },
  ].slice(0, 4);
  if (k === "programming") return [
    { label: "Which classes need a change?", ask: "Read how full each weekly class has been. Which one or two need a change, what would you try first, and how will we know it worked?" },
    { label: "Where are people waiting?", ask: "Read the waitlists. Where is there real demand, and what is the simplest way to meet it?" },
    { label: "Look at my own teaching", ask: "Read my week. Which of my classes should I keep, and which could someone else teach? Say what you can’t know." },
  ];
  if (k === "spa") return [
    { label: "How is the spa filling?", ask: "Read the spa visits for the last two weeks and the next two. What changed, which days are quiet, and what would you do about it?" },
    { label: "Write a note for after a visit", ask: "Write a warm, short thank-you for a guest after their first visit to Spa Aella. No prices and no promises about results." },
    ...(w?.spa ? [{ label: "Answer a spa request", ask: "Write a reply to someone who sent a spa request, with a space for the time we can offer." }] : []),
  ];
  if (k === "finance") return [
    { label: "What did we earn?", ask: "Read what each area earned over the last six weeks. What is up, what is down, and what is the most likely reason? Show the sums and say what you can’t tell." },
    { label: "Get me ready for payroll", ask: "Give me a short checklist to get this pay period approved and sent on time." },
    { label: "How is the café doing?", ask: "Read the café’s orders and earnings. Is anything changing, and is there enough here to be sure?" },
  ];
  return [
    { label: "Find this week’s gaps", ask: "Look at this week’s shifts, duties and dates. What needs fixing first, and who should do it?" },
    { label: "Write today’s staff note", ask: `Write a short note to the team for ${longDay(today)}: what is on, what is busy and what to watch.` },
    { label: "Look at the café", ask: "Read the café’s orders. Which days are strong, which are slow, and what one thing would you try?" },
  ];
}

/** Personal, protected and training time is told to agents as taken, never as what it is. */
const PRIVATE_LIFE = ["personal", "protected", "training"];
const when = (x: { item_date: string | null; start_time?: string | null; minutes?: number | null }) => `${x.item_date ?? "no date"}${x.start_time ? ` at ${x.start_time.slice(0, 5)} for ${x.minutes ?? 30} min` : ""}`;
/** Exactly what an agent is told. The page shows this text to the person, so nothing is sent that they can't read. */
export function agentBrief(k: AgentKey, v: AgentView, made: string[] = []): string {
  const { data, waiting: w, club } = v, today = data.now.date, owner = v.side === "owner", out: string[] = [`Today is ${longDay(today)} (${today}), ${clock(data.now.minutes)} in Michigan.`];
  const block = (title: string, l: string[]) => { if (l.length) out.push(`\n${title}:\n${l.map((x) => `- ${x}`).join("\n")}`); };
  const who = (s: Side) => (s === v.side ? "me" : "other");
  const market = inMarketing(k);
  if (market || ["chief", "events", "operations", "programming"].includes(k)) {
    const list = upcoming(v).slice(0, k === "events" ? 10 : 6);
    block("Coming up", list.map((e) => {
      const s = eventState(data.shared, e, today), n = v.numbers[e.key];
      return [`${label(e)} on ${longDay(e.date)} (${e.date})${e.start != null ? ` at ${clock(e.start)}` : ""}${e.place && e.source !== "private" ? `, ${e.place}` : ""}, event key ${e.key}`, e.round && "for members only, guests need approval", ...figures(v, e), n?.book && `reading ${n.book}`, n?.vote?.total && `book vote: ${n.vote.title ?? "tied"}, ${n.vote.total} votes, closes ${n.vote.closes}`, e.replyBy && `replies close ${e.replyBy}`, s.steps.length ? `${s.done} of ${s.steps.length} steps done` : "no steps listed yet"].filter(Boolean).join("; ");
    }));
    if (!market) block("Open steps", list.slice(0, 3).flatMap((e) => eventState(data.shared, e, today).open.slice(0, 12).map((x) => `${label(e)}: ${x.title}, by ${x.item_date ?? "no date"}, ${who(x.assigned)}${x.urgent ? ", urgent" : ""}`)));
  }
  if (market || ["chief", "operations", "events", "programming"].includes(k)) block("Shared tasks still open", data.shared.filter((x) => x.kind === "task" && isOpen(x)).slice(0, 30).map((x) => `${x.title}, ${when(x)}, ${who(x.assigned)}${x.urgent ? ", urgent" : ""}`));
  if (k === "chief" && !owner) block("Finished in the last day", data.shared.filter((x) => x.kind !== "note" && x.done_at && detroitParts(x.done_at).date >= addDays(today, -1)).slice(0, 20).map((x) => x.title));
  if (owner && k === "chief") {
    block("My own tasks", myTasks(data.mine).sort((a, b) => (a.item_date ?? "9").localeCompare(b.item_date ?? "9")).filter((x) => !PRIVATE_LIFE.includes(x.life ?? "office") || x.item_date).slice(0, 40).map((x) => `${PRIVATE_LIFE.includes(x.life ?? "office") ? "Time I am keeping for myself" : x.title}, ${when(x)}`));
    const late = slipped(data.mine, data.now).length, pay = undated(data.mine, "pay").length;
    block("Worth knowing", [late && `${plural(late, "planned task")} slipped`, pay > 1 && `${pay} payments have no date`].filter(Boolean) as string[]);
  }
  if (["chief", "operations", "programming"].includes(k)) {
    const c = club;
    block("At the club today", [...(c.classes ?? []).map((x) => `${clock(x.start)} ${x.title}, ${x.booked} of ${x.spots} booked`), c.spa && plural(c.spa.length, "spa appointment"), c.training && plural(c.training.length, "training session"), c.checkedIn != null && `${plural(c.checkedIn, "check-in")} so far`].filter(Boolean) as string[]);
    if (c.week) block("Classes this week", c.week.map((d) => `${shortDay(d.date)}: ${plural(d.classes, "class", "classes")}, ${d.booked} of ${d.spots} places booked`));
    if (owner && data.classesThrough) out.push(`\nClasses are on the schedule through ${data.classesThrough}.`);
    if (owner && data.payroll && k !== "programming") { const p = payrollState(data.payroll, data.settings, today).due; out.push(`\nPay period ${monthDay(p.start)} to ${monthDay(p.end)}: ${p.state === "open" ? "not approved yet" : p.state === "approved" ? "approved, not sent" : "sent"}${p.payday ? `, payday ${p.payday}` : ""}.`); }
  }
  if (owner && k === "finance" && data.payroll) { const p = payrollState(data.payroll, data.settings, today).due; out.push(`\nPay period ${monthDay(p.start)} to ${monthDay(p.end)}: ${p.state === "open" ? "not approved yet" : p.state === "approved" ? "approved, not sent" : "sent"}${p.payday ? `, payday ${p.payday}` : ""}.`); }
  if (owner && k === "spa" && club.spa) out.push(`\nSpa today: ${plural(club.spa.length, "appointment")}.`);
  if (market) {
    if (club.week) block("How classes are filling", club.week.map((d) => `${shortDay(d.date)}: ${plural(d.classes, "class", "classes")}, ${d.booked} of ${d.spots} places booked`));
    if (owner && v.campaigns?.length) block("Emails already sent", resultLines(v.campaigns));
    block("Already written by the marketing team, so do not repeat it", made);
  }
  if (owner && w && ["chief", "members", "operations", "spa"].includes(k)) block("Waiting for an answer (counts only)", [...waitingList(w), ...(w.duties ? [plural(w.duties, "overdue club duty", "overdue club duties")] : [])]);
  if (owner && k === "brand") {
    const m = data.mine;
    block("Ideas picked or saved", filmNext(m, 40).map((x) => `${x.topic ? `${x.topic}: ` : ""}${x.title}${x.stage === "picked" ? " (picked to film)" : ""}`));
    block("Already filmed or posted", m.filter((x) => x.kind === "brand_idea" && ["filmed", "posted"].includes(x.stage)).slice(0, 15).map((x) => x.title));
    block("Weekly rhythm", m.filter((x) => x.kind === "brand_rhythm").map((x) => `${WEEKDAYS[x.weekday ?? 0]}: ${x.title}`));
    block("Launch steps left", m.filter((x) => x.kind === "brand_launch" && isOpen(x)).slice(0, 10).map((x) => x.title));
    block("90-day targets", m.filter((x) => x.kind === "brand_target").map((x) => { const p = targetPace(x, data.settings?.brand_start ?? null, today); return `${x.title}: ${x.progress} of ${x.goal}${p ? `, should be ${p.expected} by now` : ""}`; }));
  }
  return withoutNames(out.join("\n"), data.events).slice(0, 13000);
}

/** The row a suggested task becomes when the person accepts it. */
export function taskRow(t: AgentTask, side: Side, events: ClubEvent[]) {
  const to: Side = t.who === "me" ? side : side === "owner" ? "assistant" : "owner", event = events.find((e) => e.key === t.event) ?? null;
  const base = { title: t.title, item_date: t.date };
  if (event) return { table: "shared" as const, row: { ...base, kind: "event" as const, event_key: event.key, assigned: to } };
  const timed = { ...base, start_time: t.time, minutes: t.time ? 30 : null };
  return side === "owner" && to === "owner" ? { table: "mine" as const, row: timed } : { table: "shared" as const, row: { ...timed, kind: "task" as const, assigned: to } };
}
