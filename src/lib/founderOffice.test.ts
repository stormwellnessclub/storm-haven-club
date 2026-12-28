import { describe, expect, it } from "vitest";
import { alreadyHave, asTask, columns, compare, DEFAULT_RULES, entries, notices, openings, pieceState, readDay, sortPart, sortThought, splitThought, workMinutes, type Entry, type FigureDay } from "./founderOffice";

const today = "2026-12-28"; // a Monday
const now = { date: today, minutes: 6 * 60 };
const e = (id: string, start: number, end: number, o: Partial<Entry> = {}): Entry => ({ id, kind: "teaching", title: id, who: null, day: today, start, end, booked: null, spots: null, place: null, done: false, link: null, fixed: true, ...o });
const own = (id: string, start: number, end: number, o: Partial<Entry> = {}) => e(id, start, end, { kind: "office", fixed: false, item: { id } as any, ...o });

describe("the day", () => {
  it("offers to move the owner's own thing, never a club booking", () => {
    const n = notices(today, [e("Reformer", 540, 590), own("Vendor call", 570, 600)], DEFAULT_RULES, now);
    expect(n).toHaveLength(1); expect(n[0].tone).toBe("clash"); expect(n[0].fixes.map((f) => f.id)).toEqual(["Vendor call", "Vendor call"]); expect(n[0].fixes[0]).toMatchObject({ day: today, start: 615 });
  });
  it("does not nag about two club bookings side by side", () => expect(notices(today, [e("A", 540, 600), e("B", 600, 660)], DEFAULT_RULES, now)).toEqual([]));
  it("flags a missing changeover, a long run and an overfull day", () => {
    const day = [e("A", 540, 640), e("B", 645, 740), own("Emails", 742, 800)];
    expect(notices(today, day, DEFAULT_RULES, now).map((x) => x.tone)).toEqual(["tight", "load"]);
    expect(notices(today, [e("Long", 400, 900)], DEFAULT_RULES, now).map((x) => x.key.split(":")[0])).toEqual(["run", "load"]);
  });
  it("leaves openings open, and rest never counts as work", () => {
    const day = [e("A", 540, 600), e("Rest", 720, 780, { kind: "protected", fixed: false })];
    expect(openings(day, DEFAULT_RULES)).toEqual([{ start: 390, end: 540 }, { start: 600, end: 720 }, { start: 780, end: 1080 }]); expect(workMinutes(day)).toBe(60);
  });
  it("puts overlapping things side by side", () => expect(columns([e("A", 540, 600), e("B", 560, 620), e("C", 630, 660)]).map((x) => [x.e.id, x.col, x.of])).toEqual([["A", 0, 2], ["B", 1, 2], ["C", 0, 1]]));
  it("keeps club records and the owner's own items apart", () => {
    const l = entries([{ id: "class:1", source: "teaching", title: "Reformer", who: null, day: today, start_min: 540, end_min: 590, booked: 12, spots: 12, place: "Studio", finished: false, link: "/x" }], [{ id: "m", kind: "task", title: "Rest", item_date: today, start_time: "12:00:00", minutes: 60, life: "protected" } as any], [], []);
    expect(l.map((x) => [x.id, x.fixed, x.kind])).toEqual([["class:1", true, "teaching"], ["mine:m", false, "protected"]]);
  });
});

describe("figures", () => {
  const d = (i: number, booked: number): FigureDay => ({ day: `d${i}`, booked, places: 10, spa: 1, cafe: 2, money_cents: 1000, training: 0, visits: 0 });
  it("compares with the days before, and says nothing when it can't", () => {
    const l = [...Array(7)].map((_, i) => d(i, 5)).concat([...Array(7)].map((_, i) => d(i + 7, 8)));
    expect(compare("classes", l, 7)).toEqual({ now: 80, change: 30 }); expect(compare("cafe", l.slice(-7), 7)).toEqual({ now: 14, change: null });
  });
});

describe("splitting dictation", () => {
  it("separates several things said in one breath", () => {
    expect(splitThought("okay so remind me to call the florist tomorrow and ask my assistant to print the menus also I need to look at the Saturday class waitlist")).toEqual(["Remind me to call the florist tomorrow", "Ask my assistant to print the menus", "I need to look at the Saturday class waitlist"]);
  });
  it("keeps a condition with the thing it belongs to", () => expect(splitThought("Do not send the freeze email. Until I read it")).toEqual(["Do not send the freeze email, Until I read it"]));
  it("leaves one plain thought whole", () => expect(splitThought("The salt room and the café feel like one place now")).toHaveLength(1));
  it("never drops words", () => { const t = "call Dana and order the candles by Friday also maybe we film in the salt room"; expect(splitThought(t).join(" ").toLowerCase()).toContain("salt room"); expect(splitThought(t)).toHaveLength(3); });
});

describe("reading days", () => {
  it.each([["finish the menu by Friday", "2027-01-01"], ["order towels tomorrow", "2026-12-29"], ["call her on January 5", "2027-01-05"], ["meet on May 5th", "2027-05-05"], ["send it Monday", "2027-01-04"], ["see it next Thursday", "2027-01-07"]])("%s", (t, d) => expect(readDay(t, today).date).toBe(d));
  it.each(["last Tuesday was so slow", "Saturday's class is full", "we may film at the club", "maybe film the salt room", "yesterday felt long", "February 31 is not a day"])("%s has no date", (t) => expect(readDay(t, today).date).toBeNull());
  it("reads the deadline and not the background", () => expect(readDay("last Tuesday was so slow, find out why before Friday", today).date).toBe("2027-01-01"));
});

describe("placing a thought", () => {
  const p = (w: string) => { const x = sortPart(w, today); return [x.goes_to, x.pile, x.hold]; };
  it.each([
    ["Do not send the freeze email until I read it", ["private", "decide", true]], ["Don't tell her about the payroll problem", ["private", "personal", true]],
    ["I feel like I am disappointing everyone at the spa", ["private", "personal", false]], ["Maybe film something at the club about the salt room", ["private", "idea", false]],
    ["Ask my assistant to order the candles", ["assistant", "assistant", false]], ["Call the florist tomorrow", ["assistant", "assistant", false]], ["Find out why the Tuesday class is quiet", ["agent", "agent", false]],
    ["Should we open earlier on Sundays?", ["private", "decide", false]], ["Call my mom", ["private", "personal", false]], ["Don't forget to order the towels", ["assistant", "assistant", false]],
  ])("%s", (w, want) => expect(p(w)).toEqual(want));
  it("sends a topic to the agent who knows it", () => { expect(sortPart("Look into the payroll hours", today).agent).toBe("finance"); expect(sortPart("Draft a caption for the reel", today).agent).toBe("marketing"); });
  it("handles many owners in one note", () => {
    const l = sortThought("ask my assistant to confirm the author by Thursday and find out why the reformer waitlist is so long also I feel tired and don't send the newsletter until I see it", today);
    expect(l.map((x) => x.goes_to)).toEqual(["assistant", "agent", "private", "private"]); expect(l[0].item_date).toBe("2026-12-31"); expect(l[3].hold).toBe(true);
  });
  it("turns a request into a task", () => { expect(asTask("Remind me to call the florist")).toBe("Call the florist"); expect(asTask("Ask my assistant to print the menus")).toBe("Print the menus"); });
  it("notices something already on a list", () => {
    const l = [{ id: "1", title: "Order the candles for Saturday", done_at: null }, { id: "2", title: "Call the florist", done_at: "x" }];
    expect(alreadyHave("order candles", l)?.id).toBe("1"); expect(alreadyHave("Call the florist", l)).toBeNull(); expect(alreadyHave("Order the towels", l)).toBeNull();
  });
});

it("an approval counts only for the version it was given to", () => {
  const p = { version: 2, approved_version: 1, words: "x", done_at: null, studio_id: null } as any;
  expect(pieceState(p)).toBe("draft"); expect(pieceState({ ...p, approved_version: 2 })).toBe("approved"); expect(pieceState({ ...p, studio_id: "s" })).toBe("draft");
});
