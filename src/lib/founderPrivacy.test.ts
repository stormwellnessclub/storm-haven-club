import { describe, expect, it } from "vitest";
import { LEVELS, TIME_KINDS, seenAs, timesToShare, type CalendarRule, type Series } from "./founderPrivacy";

const rules = (o: Partial<CalendarRule> = {}): CalendarRule[] => [{ life: "office", level: "private", hidden: false, ...o }];
const series: Series[] = [{ id: "s", visibility: "shared", share_show: [], share_words: null }];

describe("what an entry shows", () => {
  it("starts completely private, also when nothing is known about it", () => {
    expect(seenAs({ life: "office", visibility: null, series_id: null }, rules(), [])).toEqual({ level: "private", from: "kind" });
    expect(seenAs({ life: "office", visibility: null, series_id: null }, [], []).level).toBe("private");
  });
  it("follows its repeats unless that one was set on its own", () => {
    expect(seenAs({ life: "office", visibility: null, series_id: "s" }, rules(), series)).toEqual({ level: "shared", from: "series" });
    expect(seenAs({ life: "office", visibility: "busy", series_id: "s" }, rules(), series)).toEqual({ level: "busy", from: "entry" });
  });
  it("a hidden kind beats every other choice", () => {
    expect(seenAs({ life: "office", visibility: "collab", series_id: "s" }, rules({ hidden: true, level: "shared" }), series)).toEqual({ level: "private", from: "hidden" });
  });
});

describe("the choices offered", () => {
  it("personal, protected and booked time can only be private or busy", () => {
    for (const k of ["personal", "protected", "attending"]) expect(TIME_KINDS.find((x) => x.key === k)!.levels).toEqual(["private", "busy"]);
  });
  it("private comes first everywhere", () => { expect(LEVELS[0].key).toBe("private"); for (const k of TIME_KINDS) expect(k.levels[0]).toBe("private"); });
});

describe("sharing free hours", () => {
  it("rounds inward so a hidden start or end never shows", () => expect(timesToShare([{ start: 575, end: 725 }])).toEqual([{ start: 600, end: 720 }]));
  it("drops anything under an hour", () => expect(timesToShare([{ start: 575, end: 655 }, { start: 540, end: 590 }])).toEqual([]));
});
