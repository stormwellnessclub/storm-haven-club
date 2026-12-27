import { describe, expect, it } from "vitest";
import { callTask, dailyPost, finishedLately, privateWords, readyWork, spaWords, trainingWords, wroteToday, yourDecisions, type WaitingRecords } from "./founderWork";
import { checkWords } from "../../supabase/functions/founder-reply/rules";
import type { AgentView } from "./founderAgents";

const today = "2026-12-28"; // a Monday
const view = (o: Partial<AgentView["data"]> = {}): AgentView => ({ side: "owner", numbers: {}, waiting: { payments: 2, spa: 0, memberships: 0, privateEvents: 0, duties: 0 }, club: { classes: [], spa: [], training: [], checkedIn: 0, week: null },
  data: { now: { date: today, minutes: 600 }, mine: [], shared: [], events: [], settings: null, payroll: null, classesThrough: null, busy: [], ...o } });
const at = (d: string) => `${d}T17:00:00Z`;
const training = (id: string, created: string, o = {}) => ({ id, created_at: at(created), full_name: `Person ${id}`, email: `${id}@example.com`, service: "one_on_one", goals: null, preferred_times: null, request_status: "requested", converted_at: null, ...o });
const spa = (id: string, o = {}) => ({ id, created_at: at("2026-12-26"), name: "Ana B", service_name: "Swedish Massage", requested_date: "2027-01-02", requested_time: "14:00:00", alt_date: null, message: null, booked: false, ...o });
const event = { id: "p1", created_at: at("2026-12-20"), first_name: "Jo", last_name: "K", event_type: "Birthday", preferred_date: "2027-02-06", preferred_time: null, guest_count: 20, spaces: [], notes: null };
const none: WaitingRecords = { invites: [], training: [], spa: [], privates: [], quiet: [], applications: 0 };
const ready = (w: Partial<WaitingRecords>, done: string[] = [], v = view()) => readyWork(v, { ...none, ...w }, [], new Set(done), []);

describe("words written for the owner", () => {
  const all = [trainingWords(training("a", "2026-12-26"), today), trainingWords(training("b", "2026-10-02", { goals: "Strength", preferred_times: "Mornings" }), today), spaWords(spa("s"), today), spaWords(spa("s", { requested_date: "2026-12-20" }), today), privateWords(event, today)];
  it("can be sent as they are and keep the club's voice", () => {
    for (const w of all) { expect(checkWords(w)).toHaveProperty("words"); expect(w).not.toMatch(/—|\bgym\b|discount|\$|!/i); expect(w).toMatch(/Storm Wellness Club$/); }
  });
  it("never ask for something the person already told us", () => {
    expect(all[1]).toContain("in October"); expect(all[1]).not.toContain("What would you most like"); expect(all[1]).toContain("still good");
    expect(all[4]).toContain("Saturday, February 6 and 20 guests"); expect(all[4]).not.toMatch(/how many people|the day you have/);
  });
  it("never confirm a spa time, and ask again when the day has passed", () => {
    expect(all[2]).toContain("Saturday, January 2 at 2 pm"); expect(all[2]).toContain("not booked until");
    expect(all[3]).toContain("has passed"); expect(all[3]).not.toContain("December 20");
  });
});

describe("what is ready", () => {
  it("answers each person once, however often they asked", () => {
    const [w] = ready({ training: [training("new", "2026-12-20", { email: "Same@example.com" }), training("old", "2026-11-20", { email: "same@example.com " })] });
    expect(w.type === "send" && w.pieces.map((p) => [p.key, p.also])).toEqual([["training:new", ["training:old"]]]);
    expect(ready({ training: [training("new", "2026-12-20", { email: "same@example.com" }), training("old", "2026-11-20", { email: "same@example.com" })] }, ["training:old"])).toEqual([]);
  });
  it("drops anything answered, booked, converted or too old", () => {
    expect(ready({ spa: [spa("a"), spa("b", { booked: true })], training: [training("x", "2026-06-01"), training("y", "2026-12-20", { converted_at: at("2026-12-21") })] }, ["spa:a"])).toEqual([]);
  });
  it("gives the assistant the spa booking without the client's name", () => {
    const [w] = ready({ spa: [spa("a")] }), t = w.type === "send" ? w.pieces[0].task! : null;
    expect(t).toMatchObject({ title: "Book the Swedish Massage asked for Jan 2", item_date: today, assigned: "assistant" }); expect(JSON.stringify(t)).not.toContain("Ana");
  });
  it("picks five quiet members, most recent first, once a week", () => {
    const quiet = [...Array(8)].map((_, i) => ({ user_id: `u${i}`, name: `M${i}`, last: `2026-11-${10 + i}` })).concat({ user_id: "here", name: "Here", last: "2026-12-20" });
    const [w] = ready({ quiet }), names = w.type === "hand" ? w.pieces.map((p) => p.name) : [];
    expect(w.title).toBe("8 members have not been in for a month"); expect(names).toEqual(["M7", "M6", "M5", "M4", "M3"]);
    const task = callTask(w.type === "hand" ? w.pieces : [], view());
    expect(task.title).toBe("Call 5 quiet members");
    expect(ready({ quiet }, [], view({ shared: [{ ...task, id: "t", kind: "task", created_at: at("2026-12-27"), done_at: at("2026-12-27") } as any] }))).toEqual([]);
  });
  it("keeps the owner's own decisions apart from finished work", () => {
    const v = view({ classesThrough: "2026-12-30" });
    expect(ready({}, [], v)).toEqual([]);
    expect(yourDecisions(v, { ...none, applications: 17 }, []).map((d) => d.key)).toEqual(["classes-2026-12-30", "applications", "payments"]);
  });
  it("offers written pieces until they are settled", () => {
    const run = { id: "r1", agent: "marketing", ask: "x", status: "ready", result: { say: "", tasks: [], drafts: [{ title: "Reformer at noon", text: "Words" }] }, problem: null, taken: [], seen_at: null, created_at: at(today) } as any;
    const [w] = readyWork(view(), none, [run], new Set(), []);
    expect(w).toMatchObject({ type: "hand", title: "Reformer at noon" }); expect(readyWork(view(), none, [run], new Set(["draft:r1"]), [])).toEqual([]);
  });
});

it("counts only what was really finished in the last seven days", () => {
  const x = (key: string, kind: any, decision: any, d: string) => ({ key, kind, decision, decided_at: at(d) });
  expect(finishedLately([x("1", "invite", "sent", today), x("2", "spa", "sent", "2026-12-22"), x("3", "spa", "sent", "2026-12-20"), x("4", "training", "unsure", today), x("5", "private", "no", today)], today)).toEqual(["1 invitation sent", "1 reply sent"]);
});
it("asks for a post about the emptiest coming class, never one before nine", () => {
  const c = (name: string, date: string, start: number, booked: number) => ({ name, teacher: "Bea", date, start, booked, spots: 10 });
  const ask = dailyPost(view(), [c("Early", "2026-12-29", 420, 0), c("Reformer", "2026-12-29", 720, 2), c("Full", "2026-12-29", 780, 9)])!;
  expect(ask).toContain("Reformer with Bea"); expect(ask.length).toBeLessThan(2000); expect(dailyPost(view(), [c("Full", "2026-12-29", 780, 9)])).toBeNull();
  expect(wroteToday([{ agent: "marketing", ask, created_at: at(today) } as any], today)).toBe(true);
});
