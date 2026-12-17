import { describe, expect, it } from "vitest";
import { clubLinkIn, interestedEmails, withPersonalLink } from "./campaignSmsLink";

describe("campaign text links", () => {
  const text = "Storm Wellness Club: The 2027 Blueprint. Reserve: https://stormwellnessclub.com/events/the-2027-blueprint Reply STOP to opt out.";
  it("finds the single club link and swaps in the personal one", () => {
    const url = clubLinkIn(text);
    expect(url).toBe("https://stormwellnessclub.com/events/the-2027-blueprint");
    expect(withPersonalLink(text, url!, "0123456789ab")).toBe(
      "Storm Wellness Club: The 2027 Blueprint. Reserve: https://stormwellnessclub.com/go/0123456789ab Reply STOP to opt out.");
  });
  it("tracks through the live redirect when the short-link page is not published", () => {
    const endpoint = "https://backend.example/functions/v1/campaign-track";
    expect(withPersonalLink(text, clubLinkIn(text)!, "0123456789ab", endpoint)).toBe(
      "Storm Wellness Club: The 2027 Blueprint. Reserve: https://backend.example/functions/v1/campaign-track?t=sr&k=0123456789ab Reply STOP to opt out.");
  });
  it("leaves texts with no club link, two links or a bad code as written", () => {
    expect(clubLinkIn("Hello there")).toBeNull();
    expect(clubLinkIn("https://stormwellnessclub.com/a and https://stormwellnessclub.com/b")).toBeNull();
    expect(clubLinkIn("See https://example.com/x")).toBeNull();
    expect(withPersonalLink(text, "https://stormwellnessclub.com/events/the-2027-blueprint", "nope")).toBe(text);
  });
});

describe("people to remind about an event", () => {
  it("includes clickers, tappers and unfinished reservations, never anyone with a paid place", () => {
    const out = interestedEmails(
      [{ email: "A@x.com" }, { email: "paid@x.com" }],
      [{ email: "b@x.com" }, { email: null }],
      [{ status: "pending", buyer_email: "c@x.com" }, { status: "paid", buyer_email: "Paid@x.com" },
       { status: "pending", buyer_email: "guest@x.com" }, { status: "paid", buyer_email: "z@x.com", attendee_email: "guest@x.com" }],
    );
    expect(out.sort()).toEqual(["a@x.com", "b@x.com", "c@x.com"]);
  });
});
