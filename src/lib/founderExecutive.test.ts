import { describe, expect, it } from "vitest";
import type { ClubEvent, SharedItem } from "./founder";
import { canOffer, detroitMoment, groupOfWork, groupWork, ideaFrom, priorities, recapText, repeatText, stepsOf, STARTER_STEPS, whenText } from "./executive";

const today = "2026-12-29", now = "2026-12-29T15:00:00Z";
const item = (id: string, o: Partial<SharedItem> = {}): SharedItem => ({ id, kind: "task", title: id, note: null, event_key: null, template_key: null, item_date: null, start_time: null, minutes: null, assigned: "assistant", urgent: false, done_at: null, done_by: null, created_by: "owner", created_at: "2026-12-28T12:00:00Z", access: "own", stage: "accepted", ...o });

describe("the assistant's priorities", () => {
  it("puts sent back work first, then due follow-ups, urgent, late, dated, and undated", () => {
    const l = [item("none"), item("later", { item_date: "2027-01-03" }), item("late", { item_date: "2026-12-27" }), item("urgent", { urgent: true }), item("follow", { follow_up_at: "2026-12-29T14:00:00Z" }), item("back", { stage: "returned" }), item("notyet", { item_date: "2027-01-02", follow_up_at: "2026-12-30T14:00:00Z" })];
    expect(priorities(l, today, now).open.map((x) => x.id)).toEqual(["back", "follow", "urgent", "late", "notyet", "later", "none"]);
  });
  it("leaves out the owner's work, notes, taken back work and loose events", () => {
    expect(priorities([item("a", { assigned: "owner" }), item("b", { kind: "note" }), item("c", { revoked_at: now }), item("d", { kind: "event" }), item("e", { kind: "event", event_key: "event:1" })], today, now).open.map((x) => x.id)).toEqual(["e"]);
  });
  it("counts today by the Detroit day, and does not count work waiting for review as open", () => {
    const p = priorities([item("due", { item_date: today }), item("done", { done_at: "2026-12-30T03:00:00Z" }), item("yesterday", { done_at: "2026-12-29T03:00:00Z" }), item("sent", { stage: "review", item_date: today })], today, now);
    expect([p.done, p.total, p.waiting.length]).toEqual([1, 2, 1]);
  });
});

describe("the words on the page", () => {
  it("says when something is due", () => {
    expect(whenText(item("a", { item_date: today, start_time: "15:30:00" }), today)).toBe("Today at 3:30 pm");
    expect(whenText(item("a", { item_date: "2026-12-28" }), today)).toBe("Was due yesterday");
  });
  it("offers starter steps only until real ones exist", () => {
    expect(stepsOf(item("a")).map((s) => s.text)).toEqual(STARTER_STEPS);
    expect(stepsOf(item("a", { steps: [{ text: "Call", done: true }] }))).toHaveLength(1);
  });
  it("builds the recap from what really happened", () => {
    const t = recapText([item("Flowers", { done_at: now }), item("Quotes", { stage: "review" }), item("Tuner", { item_date: today })], today, now);
    expect(t).toContain("Finished today\n• Flowers"); expect(t).toContain("Still open\n• Tuner, today"); expect(t).toContain("look\n• Quotes");
  });
});

describe("the idea to develop", () => {
  const c = (id: string, date: string, booked: number) => ({ id, date, start: 630, name: "Reformer", booked, spots: 12 });
  it("uses the emptiest coming class and never puts a count in the draft", () => {
    const i = ideaFrom([c("today", today, 0), c("sat", "2027-01-02", 12), c("sun", "2027-01-03", 6)], [], { date: today, minutes: 600 })!;
    expect(i.title).toBe("Sunday’s Reformer has 6 open spots."); expect(i.about).toContain("Saturday’s Reformer is full."); expect(i.draft).not.toMatch(/\b6\b/);
  });
  it("turns to the next event when classes are full, and to nothing when there is neither", () => {
    const e = { key: "event:1", title: "Book club", date: "2027-01-02" } as ClubEvent;
    expect(ideaFrom([c("sat", "2027-01-02", 12)], [e], { date: today, minutes: 600 })!.title).toContain("Book club");
    expect(ideaFrom([], [], { date: today, minutes: 600 })).toBeNull();
  });
});

it("keeps follow-up times on the Detroit clock in winter and summer", () => {
  expect(detroitMoment("2026-12-29", "15:30")).toBe("2026-12-29T20:30:00.000Z");
  expect(detroitMoment("2027-07-01", "15:30")).toBe("2027-07-01T19:30:00.000Z");
});

describe("My Work groups", () => {
  it("puts every piece of work in exactly one group", () => {
    const cases: [string, Partial<SharedItem>][] = [["mine", {}], ["mine", { item_date: today }], ["late", { item_date: "2026-12-27" }], ["soon", { item_date: "2027-01-03" }], ["mine", { item_date: "2027-01-03", stage: "returned" }],
      ["storm", { stage: "review", item_date: "2026-12-27" }], ["storm", { stage: "blocked" }], ["others", { waiting_on: "the florist", item_date: "2026-12-27" }], ["support", { assigned: "owner" }], ["storm", { assigned: "owner", offer: "open" }], ["support", { access: "reply" }], ["done", { done_at: now, stage: "done" }]];
    for (const [g, o] of cases) expect(groupOfWork(item("x", o), today), JSON.stringify(o)).toBe(g);
    const l = cases.map(([, o], i) => item(`i${i}`, o)), out = groupWork(l, today); expect(Object.values(out).flat()).toHaveLength(l.length);
  });
  it("leaves out notes, taken back work and Storm's finished work", () => { for (const o of [{ kind: "note" as const }, { revoked_at: now }, { assigned: "owner" as const, done_at: now }]) expect(groupOfWork(item("x", o), today)).toBeNull(); });
  it("says how work repeats", () => {
    expect(repeatText({ repeat: "weekly", repeat_from: "2026-12-29" })).toBe("Every Tuesday"); expect(repeatText({ repeat: "monthly", repeat_from: "2027-02-28", repeat_day: 31 })).toBe("Every month on the 31st");
    for (const [d, w] of [["01", "1st"], ["11", "11th"], ["22", "22nd"], ["23", "23rd"]]) expect(repeatText({ repeat: "monthly", repeat_from: `2027-01-${d}` })).toContain(w);
  });
  it("offers only on Storm's own open work", () => { expect(canOffer(item("x", { assigned: "owner" }))).toBe(true); for (const o of [{}, { assigned: "owner" as const, access: "reply" as const }, { assigned: "owner" as const, done_at: now }, { assigned: "owner" as const, offer: "open" as const }]) expect(canOffer(item("x", o))).toBe(false); });
});
