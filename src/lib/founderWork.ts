import { addDays, clock, daysUntil, detroitParts, firstFreeDay, longDay, monthDay, plural, suggestions, toMinutes, weekdayOf, type Action, type SharedItem, type Suggestion } from "@/lib/founder";
import { agentForSuggestion, inMarketing, type AgentKey, type AgentRun, type AgentView } from "@/lib/founderAgents";
import type { ReplyKind } from "../../supabase/functions/founder-reply/rules";

/**
 * Work that is already finished when the owner opens the dashboard. It is written here from the club's own records,
 * so it needs no AI and costs nothing. Nothing leaves the club until the owner says yes to it.
 */
export type WorkKind = "invite" | ReplyKind | "quiet" | "draft";
export type Task = Pick<SharedItem, "title" | "note" | "item_date" | "assigned">;
/** One person or one piece of writing inside a job. `also` holds the keys of anything the same yes settles. */
export type Piece = { key: string; id: string; kind: WorkKind; name: string; about: string; theyWrote: string | null; words: string | null; also?: string[]; task?: Task };
export type Work =
  | { type: "send"; key: string; agent: AgentKey; title: string; why: string; yes: (n: number) => string; pieces: Piece[]; page: string }
  | { type: "hand"; key: string; agent: AgentKey; title: string; why: string; yes: (n: number) => string; pieces: Piece[]; page: string | null }
  | { type: "do"; key: string; agent: AgentKey; title: string; why: string; list: string[]; yes: string; action: Action; other?: { label: string; action: Action } };
/** Things no helper can settle: a decision, a payment or a password. */
export type Decision = { key: string; title: string; why: string; label: string; action: Action };

export type InviteRow = { id: string; created_at: string; first_name: string; last_name: string; membership_tier: string | null; referred_by_member: string | null; note: string | null };
export type TrainingRow = { id: string; created_at: string; full_name: string; email: string; service: string; goals: string | null; preferred_times: string | null; request_status: string; converted_at: string | null };
export type SpaRow = { id: string; created_at: string; name: string; service_name: string; requested_date: string | null; requested_time: string | null; alt_date: string | null; message: string | null; booked: boolean };
export type PrivateRow = { id: string; created_at: string; first_name: string; last_name: string; event_type: string | null; preferred_date: string | null; preferred_time: string | null; guest_count: number | null; spaces: string[] | null; notes: string | null };
export type QuietRow = { user_id: string; name: string; last: string | null };
export type WaitingRecords = { invites: InviteRow[]; training: TrainingRow[]; spa: SpaRow[]; privates: PrivateRow[]; quiet: QuietRow[]; applications: number };

const SIGN = "\n\nStorm Wellness Club";
const TRAINING: Record<string, string> = { one_on_one: "one-on-one personal training", private_pilates: "private Pilates", semi_private: "semi-private training" };
/** Past this many days a request is history, not somebody waiting. */
export const TOO_OLD = 120;
const age = (iso: string, today: string) => daysUntil(today, detroitParts(iso).date);
const ago = (n: number) => (n <= 0 ? "today" : n === 1 ? "yesterday" : n < 14 ? `${n} days ago` : n < 60 ? `${Math.round(n / 7)} weeks ago` : `${Math.round(n / 30)} months ago`);
const at = (d: string, t: string | null) => { const m = toMinutes(t); return `${longDay(d)}${m != null ? ` at ${clock(m)}` : ""}`; };
const and = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}`);
const has = (s: string | null | undefined) => !!s?.trim();

export function trainingWords(r: TrainingRow, today: string) {
  const what = TRAINING[r.service] ?? "personal training", old = age(r.created_at, today) > 21;
  const month = new Date(r.created_at).toLocaleDateString("en-US", { month: "long", timeZone: "America/Detroit" });
  const open = old ? `You asked us about ${what} in ${month}, and we want to be sure you got an answer. If it is still on your mind, we would love to set it up.` : `Thank you for asking about ${what}. We would love to match you with the right trainer.`;
  const goals = has(r.goals) ? "You told us what you would like to work on, and your trainer will have it before you meet." : "What would you most like to work on?";
  const times = has(r.preferred_times) ? `Are the days and times you gave us ${old ? "still " : ""}good for you?` : "Which days and times usually suit you?";
  return `${open}\n\n${goals} ${times}\n\nReply to this email and we will take it from there.${SIGN}`;
}
export function spaWords(r: SpaRow, today: string) {
  const past = !!r.requested_date && r.requested_date < today;
  if (past || !r.requested_date) return `Thank you for asking for ${r.service_name} at Spa Aella. ${past ? "The day you asked for has passed, and we would still love to have you in." : "We would love to have you in."}\n\nWhich day and time would suit you best? Reply to this email with one or two choices and we will check them for you.${SIGN}`;
  return `Thank you for asking for ${r.service_name} at Spa Aella. We have your request for ${at(r.requested_date, r.requested_time)}${r.alt_date && r.alt_date >= today ? `, with ${longDay(r.alt_date)} as your second choice` : ""}.\n\nWe are checking the schedule and will write back to confirm your time. It is not booked until you hear from us. If another day would be easier, reply to this email and tell us.${SIGN}`;
}
export function privateWords(r: PrivateRow, today: string) {
  const ahead = !!r.preferred_date && r.preferred_date >= today;
  const have = [ahead && longDay(r.preferred_date!), r.guest_count && plural(r.guest_count, "guest")].filter(Boolean) as string[];
  const need = [!ahead && "the day you have in mind", !r.guest_count && "how many people you expect", !has(r.preferred_time) && "what time you would like to begin", !r.spaces?.length && "whether you picture the café, the studio or the whole club"].filter(Boolean) as string[];
  return `Thank you for thinking of Storm Wellness Club for your event.${have.length ? ` We have you down for ${and(have)}.` : ""}\n\n${need.length ? `To put a plan together for you, we need to know ${and(need)}. ` : ""}Tell us, too, how you want the day to feel. That is where we like to begin.\n\nReply to this email and we will come back to you with a plan.${SIGN}`;
}

const nextWorkday = (v: AgentView) => { let d = firstFreeDay(v.data.now); while ([0, 6].includes(weekdayOf(d))) d = addDays(d, 1); return d; };

/** Everything ready for a yes, most pressing first. `done` holds the keys already settled. */
export function readyWork(v: AgentView, w: WaitingRecords | null, runs: AgentRun[], done: Set<string>, skips: string[]): Work[] {
  const today = v.data.now.date, out: Work[] = [], fresh = (iso: string) => age(iso, today) <= TOO_OLD, open = (p: Piece) => !done.has(p.key), day = nextWorkday(v);
  if (w) {
    const spa = w.spa.filter((r) => fresh(r.created_at) && !r.booked).map((r): Piece => {
      const past = !r.requested_date || r.requested_date < today;
      return { key: `spa:${r.id}`, id: r.id, kind: "spa", name: r.name, about: `${r.service_name}, asked ${ago(age(r.created_at, today))}${r.requested_date ? ` for ${at(r.requested_date, r.requested_time)}` : ""}`, theyWrote: r.message, words: spaWords(r, today),
        task: { title: past ? `Find a new time for a ${r.service_name} request` : `Book the ${r.service_name} asked for ${monthDay(r.requested_date!)}`, note: "It is in Spa Management, under Requests. They have been told we are checking the schedule.", item_date: today, assigned: "assistant" } };
    }).filter(open);
    if (spa.length) out.push({ type: "send", key: "spa", agent: "members", title: spa.length === 1 ? "A spa request is answered" : `${spa.length} spa requests are answered`, why: spa.length === 1 ? "The reply is written from what they asked for. Your yes sends it and gives your assistant the booking to finish today." : "Each reply is written from what they asked for. Your yes sends them and gives your assistant the bookings to finish today.", yes: (n) => (n === 1 ? "Yes, send it" : `Yes, send all ${n}`), pieces: spa, page: "/admin/spa-management?tab=requests" });

    const privates = w.privates.filter((r) => fresh(r.created_at)).map((r): Piece => ({ key: `private:${r.id}`, id: r.id, kind: "private", name: `${r.first_name} ${r.last_name}`.trim(),
      about: [r.event_type, r.preferred_date && at(r.preferred_date, null), r.guest_count && plural(r.guest_count, "guest"), `asked ${ago(age(r.created_at, today))}`].filter(Boolean).join(", "), theyWrote: r.notes, words: privateWords(r, today) })).filter(open);
    if (privates.length) out.push({ type: "send", key: "private", agent: "events", title: privates.length === 1 ? "A private event request is answered" : `${privates.length} private event requests are answered`, why: privates.length === 1 ? "The reply asks only for what they have not told us yet." : "Each reply asks only for what they have not told us yet.", yes: (n) => (n === 1 ? "Yes, send it" : `Yes, send all ${n}`), pieces: privates, page: "/admin/private-events" });

    const invites = w.invites.filter((r) => fresh(r.created_at)).map((r): Piece => ({ key: `invite:${r.id}`, id: r.id, kind: "invite", name: `${r.first_name} ${r.last_name}`.trim(),
      about: [r.membership_tier, has(r.referred_by_member) && `sent by ${r.referred_by_member}`, `asked ${ago(age(r.created_at, today))}`].filter(Boolean).join(", "), theyWrote: r.note, words: null })).filter(open);
    if (invites.length) out.push({ type: "send", key: "invite", agent: "members", title: invites.length === 1 ? "One person is waiting for an invitation" : `${invites.length} people are waiting for an invitation`, why: invites.length === 1 ? "Your yes sends them your private invitation to apply." : "Each gets your private invitation to apply. Untick anyone you do not want to invite.", yes: (n) => (n === 1 ? "Yes, invite them" : `Yes, invite all ${n}`), pieces: invites, page: "/admin/membership-invitations" });

    // One reply per person, however many times they asked.
    const people = new Map<string, TrainingRow[]>();
    for (const r of w.training.filter((x) => fresh(x.created_at) && !x.converted_at && !["confirmed", "declined", "cancelled"].includes(x.request_status))) { const k = r.email.trim().toLowerCase(); people.set(k, [...(people.get(k) ?? []), r]); }
    const training = [...people.values()].filter((l) => !l.some((r) => done.has(`training:${r.id}`))).map((l): Piece => {
      const r = [...l].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
      return { key: `training:${r.id}`, id: r.id, kind: "training", name: r.full_name, about: `${TRAINING[r.service] ?? "Personal training"}, asked ${ago(age(r.created_at, today))}`, theyWrote: [r.goals, r.preferred_times].filter(has).join("\n") || null, words: trainingWords(r, today), also: l.filter((x) => x !== r).map((x) => `training:${x.id}`) };
    }).sort((a, b) => w.training.findIndex((x) => x.id === a.id) - w.training.findIndex((x) => x.id === b.id));
    if (training.length) out.push({ type: "send", key: "training", agent: "members", title: training.length === 1 ? "A training question is answered" : `${training.length} training questions are answered`, why: training.length === 1 ? "This is still marked new on your site. Say no if you have already talked to them." : "These are still marked new on your site. Untick anyone you have already talked to.", yes: (n) => (n === 1 ? "Yes, send it" : `Yes, send all ${n}`), pieces: training, page: "/admin/training-requests" });

    const quiet = w.quiet.filter((r) => !r.last || daysUntil(today, r.last) >= 30).sort((a, b) => (b.last ?? "").localeCompare(a.last ?? "")).map((r): Piece => ({ key: `quiet:${r.user_id}:${today.slice(0, 7)}`, id: r.user_id, kind: "quiet", name: r.name, about: r.last ? `Last here ${monthDay(r.last)}` : "No visit on record", theyWrote: null, words: null })).filter(open);
    // Five at a time, once a week: a list somebody can really finish.
    if (quiet.length && !skips.includes("quiet") && !v.data.shared.some((x) => x.kind === "task" && /^Call \d+ quiet member/.test(x.title) && daysUntil(today, detroitParts(x.created_at).date) < 7)) {
      const five = quiet.slice(0, 5);
      out.push({ type: "hand", key: "quiet", agent: "members", title: `${plural(quiet.length, "member")} ${quiet.length === 1 ? "has" : "have"} not been in for a month`, why: `I picked ${five.length === 1 ? "the one" : `the ${five.length}`} who left most recently, because they are the easiest to bring back. Your yes gives your assistant the names, what to say and a day.`, yes: (n) => `Yes, have my assistant call ${n === 1 ? "them" : `these ${n}`}`, pieces: five, page: null });
    }
  }

  for (const r of runs.filter((x) => x.status === "ready" && x.result?.drafts.length && !done.has(`draft:${x.id}`) && age(x.created_at, today) <= 3).slice(0, 3))
    out.push({ type: "hand", key: `draft:${r.id}`, agent: r.agent, title: r.result!.drafts.length === 1 ? r.result!.drafts[0].title : `${r.result!.drafts.length} pieces are written`, why: r.agent === "brand" ? "Your yes puts it on your own list, ready to film." : "Your yes gives it to your assistant to post or send.", yes: () => (r.agent === "brand" ? "Yes, save it for me" : "Yes, give it to my assistant"),
      pieces: r.result!.drafts.map((d, i) => ({ key: `draft:${r.id}`, id: `${r.id}-${i}`, kind: "draft", name: d.title, about: d.flags?.length ? `Look at this first. ${d.flags.join(". ")}.` : "", theyWrote: null, words: d.text, task: { title: `${d.kind === "plan" ? "Follow" : d.kind === "email" || d.kind === "text" ? "Send" : inMarketing(r.agent) ? "Post" : "Use"}: ${d.title}`.slice(0, 300), note: d.text, item_date: r.agent === "brand" ? null : day, assigned: r.agent === "brand" ? "owner" : "assistant" } })), page: null });

  for (const s of suggestions(v.data)) {
    if (skips.includes(s.key)) continue;
    const i = s.actions.findIndex((a) => doable(a.action));
    if (i < 0) continue;
    const other = s.actions.find((_, j) => j !== i);
    out.push({ type: "do", key: s.key, agent: agentForSuggestion(s.key), title: s.title, why: s.why, list: s.list, yes: `Yes, ${s.actions[i].label[0].toLowerCase()}${s.actions[i].label.slice(1)}`, action: s.actions[i].action, other });
  }
  return out;
}
/** Opening a page or ticking "done" is still the owner's own work, so neither counts as work done for them. */
const doable = (a: Action) => !["open", "link", "finish"].includes(a.do);

/** What is left once the helpers have done their part. */
export function yourDecisions(v: AgentView, w: WaitingRecords | null, skips: string[]): Decision[] {
  const out: Decision[] = [], left: Suggestion[] = suggestions(v.data).filter((s) => !skips.includes(s.key) && !s.actions.some((a) => doable(a.action)) && !/^launch-/.test(s.key));
  for (const s of left) out.push({ key: s.key, title: s.title, why: s.why, label: s.actions[0].label, action: s.actions[0].action });
  if (w?.applications) out.push({ key: "applications", title: `${plural(w.applications, "application")} ${w.applications === 1 ? "is" : "are"} waiting for your answer`, why: "Only you decide who joins.", label: "See who applied", action: { do: "link", to: "/admin/founder?page=decisions&records=applications_waiting" } });
  if (v.waiting?.payments) out.push({ key: "payments", title: `${plural(v.waiting.payments, "payment")} did not go through`, why: "See who it is and what has been tried.", label: "See the payments", action: { do: "link", to: "/admin/founder?page=decisions&records=failed_payments" } });
  return out;
}

/** The call list the assistant gets: who, when they were last in, and words to use. */
export function callTask(pieces: Piece[], v: AgentView): Task {
  return { title: `Call ${plural(pieces.length, "quiet member")}`, item_date: nextWorkday(v), assigned: "assistant",
    note: `${pieces.map((p) => `- ${p.name}. ${p.about}.`).join("\n")}\n\nWhat to say: “Hi, it’s Storm Wellness Club. We haven’t seen you in a little while and wanted to ask how you are. Is there anything we can do to make it easier to come in?”\n\nListen first. Do not bring up dues, fees or agreements. Write down what they tell you and leave the owner a note.` };
}

export type Settled = { key: string; kind: WorkKind; decision: "sending" | "sent" | "unsure" | "given" | "no"; decided_at: string };
/** What the helpers finished in the last seven days, counted from the record and never estimated. */
export function finishedLately(l: Settled[], today: string): string[] {
  const from = addDays(today, -6), n = (k: WorkKind, d: Settled["decision"]) => l.filter((x) => x.kind === k && x.decision === d && detroitParts(x.decided_at).date >= from).length;
  const replies = n("spa", "sent") + n("private", "sent") + n("training", "sent"), invites = n("invite", "sent"), calls = n("quiet", "given"), drafts = n("draft", "given");
  return [invites && `${plural(invites, "invitation")} sent`, replies && `${plural(replies, "reply", "replies")} sent`, calls && `${plural(calls, "member")} given to your assistant to call`, drafts && `${plural(drafts, "piece")} of writing passed on`].filter(Boolean) as string[];
}

/** The one post Marketing writes each day when daily writing is on: about the emptiest class in the next three days. */
export function dailyPost(v: AgentView, classes: { name: string; teacher: string | null; date: string; start: number; booked: number; spots: number }[]): string | null {
  const { date: today, minutes } = v.data.now;
  const c = classes.filter((x) => x.spots > 0 && x.booked / x.spots < 0.6 && x.start >= 9 * 60 && (x.date > today || x.start > minutes + 180) && daysUntil(x.date, today) <= 3).sort((a, b) => a.booked / a.spots - b.booked / b.spots || a.date.localeCompare(b.date))[0];
  if (!c) return null;
  return `Daily post. Write one Instagram caption that makes someone want to be in this class: ${c.name}${c.teacher ? ` with ${c.teacher}` : ""}, ${longDay(c.date)} at ${clock(c.start)}. Write about how it feels to be in the room, in a thoughtful voice. Classes are open to people who are not members. No prices, passes, offers, health claims, countdowns or numbers of places left. Return exactly one draft and no tasks. Start the draft’s title with the class name and say what to photograph.`;
}
export const wroteToday = (runs: AgentRun[], today: string) => runs.some((r) => r.agent === "marketing" && r.ask.startsWith("Daily post.") && detroitParts(r.created_at).date === today);
