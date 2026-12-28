import { describe, expect, it } from "vitest";
import { checkCopy, cleanHandoffs, HOUSE, MARKETING_KEYS, repairAsk } from "../../supabase/functions/founder-agent/marketing";
import { cleanResult, instructionsFor, schemaFor } from "../../supabase/functions/founder-agent/rules";
import { marketingJobs, marketingNow, MARKETING_TEAM, planMonth } from "./founderMarketing";

describe("the club's rules on finished words", () => {
  it("catches what the owner never allows, in anything people outside will read", () => {
    for (const [words, say] of [["Better than any gym", /gym/], ["Take 20% off", /discount/], ["Only 3 spots left", /urgency/], ["A place for women", /women/], ["A detox wrap", /health/], ["Your sanctuary", /wellness phrase/], ["Come in 🌿", /emoji/], ["Dr. Storm says hello", /title/], ["Storm Fitness", /old/]] as const)
      for (const kind of ["post", "video", "email", "text"] as const) expect(checkCopy(kind, words).join(), `${kind}: ${words}`).toMatch(say);
  });
  it("holds public posts to more: no price, no shouting, no buying instructions, no class before 9", () => {
    for (const words of ["See you Friday!", "Tickets are $45", "Link in bio", "Comment “STORM” for the details", "Ride at 6 am", "Ride at 8:30am"]) { expect(checkCopy("post", words), words).toHaveLength(1); expect(checkCopy("video", words), words).toHaveLength(1); }
    expect(checkCopy("email", "Your seat is $45. Doors open at 6:30 am.")).toEqual([]);
  });
  it("leaves good words alone", () => {
    for (const words of ["How to kidnap me: say there is a sauna and a sandwich.", "Doors at 6 pm. Dinner after.", "Happily held hostage at Storm Wellness Club.", "Storm turned 10 classes into a week.", "We offer quiet.", "She secured a seat by the window."]) expect(checkCopy("post", words), words).toEqual([]);
  });
  it("keeps texts short with one link, and lets a plan name what to avoid", () => {
    expect(checkCopy("text", "a".repeat(301)).join()).toMatch(/301 characters/); expect(checkCopy("text", "https://a.co https://b.co")).toEqual(["Has more than one link"]);
    expect(checkCopy("plan", "Reject: the gym discount!")).toEqual([]);
  });
});

describe("answers from the marketing team", () => {
  const raw = (o: object) => ({ say: "Here it is.", drafts: [], tasks: [], ...o });
  it("marks a broken piece instead of hiding it, and treats an unnamed kind as public", () => {
    const r = cleanResult(raw({ drafts: [{ title: "One", text: "Come in!", kind: "post" }, { title: "Two", text: "Tickets $20", kind: "?" }, { title: "Three", text: "Quiet.", kind: "post" }] }), "2027-01-04", "reels")!;
    expect(r.drafts.map((d) => d.flags)).toEqual([["Has an exclamation point"], ["Shows a price"], undefined]); expect(r.drafts[1].kind).toBe("post");
    expect(repairAsk(r.drafts)).toMatch(/"One": Has an exclamation point/); expect(repairAsk(r.drafts)).not.toMatch(/Three/);
  });
  it("leaves the other agents' answers exactly as they were", () => {
    expect(cleanResult(raw({ drafts: [{ title: "One", text: "Come in!" }], handoffs: [{ agent: "reels", ask: "x" }] }), "2027-01-04", "chief")!.drafts).toEqual([{ title: "One", text: "Come in!" }]);
  });
  it("only the director hands work over, only to specialists, once each, five at most", () => {
    const list = ["reels", "reels", "marketing", "chief", "ghost", "planner", "voice", "growth", "campaigns", "ads"].map((agent) => ({ agent, ask: `Do ${agent}` }));
    expect(cleanHandoffs([...list, null, { agent: "audience", ask: " " }]).map((h) => h.agent)).toEqual(["reels", "planner", "voice", "growth", "campaigns"]);
    expect(cleanResult(raw({ handoffs: list }), "2027-01-04", "marketing")!.handoffs).toHaveLength(5); expect(cleanResult(raw({ handoffs: list }), "2027-01-04", "reels")).not.toHaveProperty("handoffs");
    const strict = (o: any): void => { if (o?.type === "object") { expect([...o.required].sort()).toEqual(Object.keys(o.properties).sort()); expect(o.additionalProperties).toBe(false); } if (o && typeof o === "object") Object.values(o).forEach(strict); };
    for (const k of ["chief", ...MARKETING_KEYS] as const) strict(schemaFor(k));
    expect(schemaFor("marketing").required).toContain("handoffs"); expect(schemaFor("reels").required).not.toContain("handoffs");
  });
  it("every specialist works under the house rules, on both sides", () => {
    for (const k of MARKETING_KEYS) for (const side of ["owner", "assistant"] as const) expect(instructionsFor(k, side)).toContain(HOUSE);
    expect(instructionsFor("chief", "owner")).not.toContain(HOUSE);
  });
});

describe("what each specialist offers", () => {
  const e = (round: any) => ({ key: "a", title: "Winter ritual", date: "2027-01-08", places: 20, round }) as any;
  it("has clear jobs that fit in one request, each said once", () => {
    for (const fill of [undefined, e(null), e({})]) for (const a of MARKETING_TEAM) {
      const jobs = marketingJobs(a.key, "2026-12-28", fill); expect(jobs.length).toBeGreaterThanOrEqual(3); expect(new Set(jobs.map((j) => j.label)).size).toBe(jobs.length);
      for (const j of jobs) { expect(j.ask.length).toBeLessThan(700); expect(j.label.length).toBeLessThan(60); expect(/^(Read these|Read this|Judge this|Write our reply|Check these|Turn this|Read our profile|Here is)/.test(j.ask), j.label).toBe(!!j.needs); }
      expect(marketingNow(a.key, "2026-12-28", fill ? { e: fill, left: 15 } : undefined, null).line).toBeTruthy();
    }
  });
  it("never offers a public film for a members-only evening", () => {
    expect(marketingJobs("reels", "2027-01-01", e({})).some((j) => /Winter/.test(j.label))).toBe(false); expect(marketingJobs("campaigns", "2027-01-01", e({}))[0].ask).toMatch(/members only.*No public post/);
  });
  it("plans the next month across the new year", () => { expect(planMonth("2026-12-28")).toBe("January 2027"); expect(planMonth("2027-01-31")).toBe("February 2027"); });
});
