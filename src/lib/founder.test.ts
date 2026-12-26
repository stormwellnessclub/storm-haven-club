import { describe, expect, it } from "vitest";
import * as f from "./founder";

const now = { date: "2027-01-04", minutes: 8 * 60 }; // a Monday
let n = 0;
const mine = (o: Partial<f.PrivateItem>): f.PrivateItem => ({ id: `p${++n}`, kind: "task", title: "Thing", note: null, topic: null, item_date: null, start_time: null, minutes: null, weekday: null, stage: "idea", goal: null, progress: 0, sort_order: n, done_at: null, created_at: "2027-01-01", ...o });
const shared = (o: Partial<f.SharedItem>): f.SharedItem => ({ id: `s${++n}`, kind: "task", title: "Thing", note: null, event_key: null, template_key: null, item_date: null, start_time: null, minutes: null, assigned: "assistant", urgent: false, done_at: null, done_by: null, created_by: "owner", created_at: `2027-01-01T00:00:${String(n % 60).padStart(2, "0")}`, ...o });
const event = (o: Partial<f.ClubEvent> = {}): f.ClubEvent => ({ key: "event:1", title: "Book club", date: "2027-01-10", start: 1080, minutes: 90, place: null, source: "club", link: null, ...o });
const data = (o: Partial<f.FounderData> = {}): f.FounderData => ({ now, mine: [], shared: [], events: [], settings: { payday_offset_days: 5, brand_start: null }, payroll: [], classesThrough: "2027-03-01", busy: [], ...o });
const keys = (d: f.FounderData) => f.suggestions(d).map((x) => x.key.split("-")[0]);

describe("days", () => {
  it("reads event times as Detroit days, in winter and summer", () => {
    expect(f.detroitParts("2027-01-05T02:30:00Z")).toEqual({ date: "2027-01-04", minutes: 1290 });
    expect(f.detroitParts("2027-07-05T02:30:00Z")).toEqual({ date: "2027-07-04", minutes: 1350 });
  });
  it("crosses the clock change and year end without losing a day", () => {
    expect(f.addDays("2027-03-13", 2)).toBe("2027-03-15");
    expect(f.weekStart("2027-01-03")).toBe("2026-12-28");
    expect(f.clock(0)).toBe("12 am"); expect(f.clock(750)).toBe("12:30 pm");
  });
});

describe("quick notes", () => {
  it("understands days and times and leaves other words alone", () => {
    expect(f.readQuick("call the florist tomorrow at 3pm", now.date)).toEqual({ title: "Call the florist", date: "2027-01-05", start: 900 });
    expect(f.readQuick("Order towels on Friday", now.date)).toEqual({ title: "Order towels", date: "2027-01-08", start: null });
    expect(f.readQuick("Plan Monday", now.date).date).toBe("2027-01-11");
    expect(f.readQuick("Plan the Friday class lineup", now.date)).toEqual({ title: "Plan the Friday class lineup", date: null, start: null });
    expect(f.readQuick("tomorrow", now.date)).toEqual({ title: "Tomorrow", date: null, start: null });
  });
});

describe("free time", () => {
  it("fits around what is booked and skips weekends", () => {
    expect(f.findTime(60, [{ date: now.date, start: 570, minutes: 60 }], now)).toEqual({ date: now.date, start: 645 });
    expect(f.findTime(60, [], { date: "2027-01-08", minutes: 17 * 60 + 30 })).toEqual({ date: "2027-01-11", start: 540 });
    expect(f.findTime(600, [], now)).toBeNull();
    expect(f.findTime(75, [], now, 14, 2)?.date).toBe("2027-01-05");
  });
});

describe("what needs you", () => {
  it("is quiet when nothing is waiting", () => {
    const paid = f.payrollState([], null, now.date).due;
    expect(f.suggestions(data({ payroll: [{ start_date: paid.start, end_date: paid.end, status: "approved", sent_at: "2027-01-04" }] }))).toEqual([]);
  });
  it("turns loose payments into one sitting and puts a near event above it", () => {
    const d = data({ payroll: null, mine: [mine({ title: "Pay the rent" }), mine({ title: "Charge the workshop" })], events: [event({ date: "2027-01-06" })], shared: [shared({ kind: "event", event_key: "event:1", title: "Order food" })] });
    expect(keys(d)).toEqual(["event", "sit"]);
    expect(f.suggestions(d)[1].actions[0].action).toMatchObject({ do: "sitting", minutes: 30, date: "2027-01-04" });
  });
  it("offers a starter list once and never dates a step in the past", () => {
    const e = event(), d = data({ payroll: null, events: [e] });
    expect(keys(d)).toEqual(["start"]);
    expect(f.starterSteps(e, now.date).every((s) => s.item_date >= now.date)).toBe(true);
    expect(new Set(f.starterSteps(e, now.date).map((s) => s.template_key)).size).toBe(10);
  });
  it("dates the assistant's work on working days clear of events, urgent and replies first", () => {
    const l = [shared({ title: "Draft January class schedule" }), shared({ title: "Reply to careers email" }), shared({ title: "Tidy the shelf", urgent: true }), shared({ title: "Done", done_at: "x" })];
    expect(f.suggestDates(l, [event({ date: "2027-01-05" })], now.date).map((x) => [x.item.title, x.date])).toEqual([["Tidy the shelf", "2027-01-06"], ["Reply to careers email", "2027-01-07"], ["Draft January class schedule", "2027-01-08"]]);
  });
  it("warns when classes run out, and says so plainly when they already have", () => {
    expect(f.suggestions(data({ payroll: null, classesThrough: "2027-01-08" }))[0]).toMatchObject({ rank: 86 });
    expect(f.suggestions(data({ payroll: null, classesThrough: "2027-01-02" }))[0].title).toMatch(/no upcoming classes/);
  });
  it("does not call something late before its time has passed", () => {
    const l = [mine({ item_date: now.date, start_time: "09:00:00" }), mine({ item_date: now.date }), mine({ item_date: "2027-01-03" })];
    expect(f.slipped(l, now).map((x) => x.item_date)).toEqual(["2027-01-03"]);
  });
});

describe("payroll", () => {
  it("uses the Payroll page's own periods and stops once sent", () => {
    const p = f.payrollState([], { payday_offset_days: 5, brand_start: null }, now.date);
    expect([p.due.start, p.due.end, p.due.payday, p.due.state]).toEqual(["2026-12-14", "2026-12-27", "2027-01-01", "open"]);
    expect(p.current.start).toBe("2026-12-28");
    expect(keys(data({ payroll: [{ start_date: p.due.start, end_date: p.due.end, status: "approved", sent_at: null }] }))).toEqual(["pay"]);
  });
  it("keeps an unsent payroll on the page after payday", () => {
    const late = f.suggestions(data({ now: { date: "2027-01-10", minutes: 480 } }))[0];
    expect(late.rank).toBe(96); expect(late.why).toMatch(/Payday was Fri, Jan 1/);
  });
  it("says nothing about payroll when it could not be read", () => expect(keys(data({ payroll: null, settings: null }))).toEqual([]));
});

const PLAN = `# Launch checklist
- Record the five interviews
  Origin, beliefs, builder, person, future
- Plan the photo day
# Video ideas: Psychology
- Why knowing better is not doing better
- Starting over
# Video ideas: Founder
- The original idea
# Weekly rhythm
- Tuesday, 75 minutes: Record conversations
- Someday: ignored
# 90-day targets
- 60 short videos
# Roadmap: January to March 2027-01-01
- Photo day
# Notes to self
- not an item`;
describe("my brand", () => {
  const plan = f.readBrandPlan(PLAN), items = plan.map((x) => mine(x as any));
  it("reads a pasted plan and never adds the same line twice", () => {
    expect(plan.map((x) => x.kind)).toEqual(["brand_launch", "brand_launch", "brand_idea", "brand_idea", "brand_idea", "brand_rhythm", "brand_target", "brand_roadmap"]);
    expect(plan[0].note).toMatch(/^Origin/);
    expect(plan[5]).toMatchObject({ weekday: 2, minutes: 75, title: "Record conversations" });
    expect(plan[6]).toMatchObject({ goal: 60, title: "Short videos" });
    expect(plan[7]).toMatchObject({ topic: "January to March", item_date: "2027-01-01" });
    expect(f.notAddedYet(plan, items)).toEqual([]);
    expect(f.notAddedYet([...plan, ...plan], [])).toHaveLength(plan.length);
  });
  it("mixes topics when choosing what to film, and picked ideas come first", () => {
    expect(f.filmNext(items, 2).map((x) => x.topic)).toEqual(["Psychology", "Founder"]);
    expect(f.filmNext(items.map((x) => (x.title === "Starting over" ? { ...x, stage: "picked" as const } : x)), 1)[0].title).toBe("Starting over");
  });
  it("suggests filming on the filming day and stops once it is booked", () => {
    const d = data({ payroll: null, mine: items });
    expect(keys(d)).toEqual(["film", "launch"]);
    expect(f.suggestions(d)[0].actions[0].action).toMatchObject({ do: "film", date: "2027-01-05", start: 540, minutes: 75 });
    expect(keys({ ...d, mine: [...items, mine({ title: "Film 3 videos", item_date: "2027-01-05" })] })).toEqual(["launch"]);
  });
  it("measures targets against the days gone by", () => {
    const t = items.find((x) => x.kind === "brand_target")!;
    expect(f.targetPace({ ...t, progress: 5 }, "2026-12-20", now.date)).toEqual({ expected: 10, behind: 5, daysLeft: 75 });
    expect(f.targetPace(t, null, now.date)).toBeNull();
    expect(f.currentRoadmap(items, now.date)?.topic).toBe("January to March");
  });
});
describe("event figures", () => {
  const e = { key: "event:1", title: "Evening", date: "2027-01-14", start: 1140, minutes: 120, place: null, source: "club" as const, link: null, places: 30 };
  it("shows replies for a society night and places for a ticketed one, and skips what is empty", () => {
    expect(f.eventFigures(e, { going: 12, waiting: 8, cannot: 3, waitlist: 0, requests: 0 }).map((x) => `${x.n} ${x.label}`)).toEqual(["12 going", "8 no answer yet", "3 can’t make it"]);
    expect(f.eventFigures(e, { sold: 0, waitlist: 2, requests: 1 }).map((x) => `${x.n} ${x.label}`)).toEqual(["0 of 30 places taken", "2 on the waitlist", "1 guest request to answer"]);
    expect(f.eventFigures({ ...e, source: "private", guests: 40 }, { portalOpen: 2, portalTotal: 6 }).map((x) => `${x.n} ${x.label}`)).toEqual(["40 guests expected", "2 of 6 portal tasks open"]);
  });
});
