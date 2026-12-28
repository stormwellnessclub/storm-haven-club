import { describe, expect, it } from "vitest";
import type { ClubEvent, FounderData, PrivateItem, SharedItem } from "./founder";
import * as a from "./founderAgents";

const now = { date: "2027-01-04", minutes: 480 };
const ev = (o: Partial<ClubEvent> = {}): ClubEvent => ({ key: "event:1", title: "Winter ritual", date: "2027-01-08", start: 1080, minutes: 90, place: "Studio", source: "club", link: null, places: 20, ...o });
const mine = (o: Partial<PrivateItem>): PrivateItem => ({ id: Math.random() + "", kind: "task", title: "Thing", note: null, topic: null, item_date: null, start_time: null, minutes: null, weekday: null, stage: "idea", goal: null, progress: 0, sort_order: 0, done_at: null, created_at: "2027-01-01", ...o });
const shared = (o: Partial<SharedItem>): SharedItem => ({ id: Math.random() + "", kind: "task", title: "Thing", note: null, event_key: null, template_key: null, item_date: null, start_time: null, minutes: null, assigned: "assistant", urgent: false, done_at: null, done_by: null, created_by: "owner", created_at: "2027-01-01", ...o });
const view = (d: Partial<FounderData> = {}, o: Partial<a.AgentView> = {}): a.AgentView => ({ side: "owner", data: { now, mine: [], shared: [], events: [], settings: null, payroll: null, classesThrough: "2027-03-01", busy: [], ...d }, numbers: {}, waiting: { payments: 0, spa: 0, memberships: 0, privateEvents: 0, duties: 0 }, club: { classes: [], spa: [], training: [], checkedIn: 0, week: null }, ...o });
const party = ev({ key: "private:9", title: "Smith family shower", source: "private", places: null });

describe("what agents are told", () => {
  it("never includes client names, emails or phone numbers from club records", () => {
    const v = view({ events: [party, ev()], mine: [mine({ title: "Call Smith family shower at 734-555-0100 or jo@x.test" })] }, { numbers: { "event:1": { sold: 5, people: { going: ["Jo Guest"], waiting: [], cannot: [] } } } });
    for (const x of a.AGENTS) expect(a.agentBrief(x.key, v)).not.toMatch(/Smith|555-0100|x\.test|Jo Guest/);
    expect(a.agentBrief("chief", v)).toMatch(/Call Private event at \[phone\] or \[email\]/);
    expect(a.agentBrief("events", v)).toMatch(/Winter ritual on Friday, January 8 \(2027-01-08\).*event key event:1; 5 of 20 places taken/);
  });
  it("keeps the owner's private list and brand with the agents that need them", () => {
    const v = view({ mine: [mine({ title: "Secret errand" }), mine({ kind: "brand_idea", title: "Starting over" })] });
    expect(a.agentBrief("chief", v)).toMatch(/Secret errand/);
    for (const k of ["events", "marketing", "members", "operations", "brand"] as const) expect(a.agentBrief(k, v)).not.toMatch(/Secret errand/);
    expect(a.agentBrief("brand", v)).toMatch(/Starting over/);
    expect(a.agentBrief("marketing", v)).not.toMatch(/Starting over/);
  });
  it("gives the assistant's agents nothing about payroll or what is waiting", () => {
    const v = view({ payroll: [] }, { side: "assistant", waiting: null });
    expect(a.teamFor("assistant").map((x) => x.key)).toEqual(["chief", "events", "marketing"]);
    for (const x of a.teamFor("assistant")) expect(a.agentBrief(x.key, v)).not.toMatch(/Pay period|Waiting for an answer/);
  });
});
describe("what agents say", () => {
  it("speaks from live numbers, with the right grammar", () => {
    const v = view({ events: [ev()] }, { numbers: { "event:1": { sold: 5 } }, waiting: { payments: 1, spa: 0, memberships: 2, privateEvents: 0, duties: 3 }, club: { classes: [{ id: "c", start: 540, end: 590, title: "Flow", detail: "", booked: 9, spots: 20 }], spa: null, training: null, checkedIn: null, week: null } });
    expect(a.agentNow("events", v)).toEqual({ line: "Winter ritual is Friday. 5 of 20 places taken.", needs: true });
    expect(a.agentNow("marketing", v)).toEqual({ line: "Winter ritual has 15 places left to fill by Friday.", needs: true });
    expect(a.agentNow("members", v).line).toBe("1 failed payment and 2 membership requests are waiting.");
    expect(a.agentNow("operations", v).line).toBe("3 duties overdue."); expect(a.agentNow("programming", v).line).toBe("1 class today, 9 booked.");
  });
  it("puts the day in words without claiming a quiet day it has not checked", () => {
    const c = { id: "c", start: 540, end: 590, title: "Flow", detail: "" }, none = { spa: null, training: null, checkedIn: null, week: null };
    expect(a.dayInWords(view({ events: [ev()] }, { club: { ...none, classes: [c, c], spa: [c] } }))).toBe("2 classes and 1 spa appointment at the club today. Winter ritual is Friday.");
    expect(a.dayInWords(view({}, { club: { ...none, classes: [] } }))).toBe("A quiet day at the club.");
    expect(a.dayInWords(view({}, { club: { ...none, classes: null } }))).toBe("Here is your day.");
  });
  it("offers work in every area, even on an empty dashboard", () => {
    for (const x of a.AGENTS) { expect(a.agentJobs(x.key, view()).length).toBeGreaterThan(0); expect(a.agentNow(x.key, view()).line).not.toMatch(/undefined|NaN|null/); }
  });
  it("never offers a public post for a members-only night", () => {
    const v = view({ events: [ev({ round: "round-2" })] });
    expect(a.agentJobs("marketing", v)[0].ask).toMatch(/members only.*No public post/); expect(a.agentJobs("marketing", v).some((j) => /video/.test(j.label))).toBe(false);
    expect(a.agentBrief("marketing", v)).toMatch(/for members only/);
  });
  it("sends each suggestion to the right agent", () => {
    expect(["pay-2027-open", "payday", "classes-x", "event-e", "start-e", "film-x", "launch-x", "sit-pay-3"].map(a.agentForSuggestion)).toEqual(["finance", "finance", "programming", "events", "events", "brand", "brand", "chief"]);
  });
});
describe("accepting a task", () => {
  const t = (o: Partial<a.AgentTask>): a.AgentTask => ({ title: "Do it", date: "2027-01-05", time: "15:00", who: "me", event: null, ...o });
  it("puts it on the right list for either side", () => {
    expect(a.taskRow(t({}), "owner", [])).toEqual({ table: "mine", row: { title: "Do it", item_date: "2027-01-05", start_time: "15:00", minutes: 30 } });
    expect(a.taskRow(t({ who: "other" }), "owner", [])).toMatchObject({ table: "shared", row: { kind: "task", assigned: "assistant" } });
    expect(a.taskRow(t({}), "assistant", [])).toMatchObject({ table: "shared", row: { assigned: "assistant" } });
    expect(a.taskRow(t({ who: "other" }), "assistant", [])).toMatchObject({ table: "shared", row: { assigned: "owner" } });
  });
  it("joins a real event's list, and ignores an event that does not exist", () => {
    expect(a.taskRow(t({ event: "event:1" }), "owner", [ev()])).toMatchObject({ table: "shared", row: { kind: "event", event_key: "event:1", assigned: "owner" } });
    expect(a.taskRow(t({ event: "event:made-up" }), "owner", [ev()]).table).toBe("mine");
  });
});
