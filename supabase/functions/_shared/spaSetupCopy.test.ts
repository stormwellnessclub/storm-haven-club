import { describe, expect, it } from "vitest";
import { hasMissing, lastClientNudge, missingLabels, nudgeContent, nudgeLogged, serviceLabel, setupLink, whenPhrases, type SetupStatus } from "./spaSetupCopy";

const base: SetupStatus = {
  appointment_id: "4cfb88fa-0d58-4624-ab3c-edfdea899bf1", user_id: "u1", client_name: "Zarri-anne Baugh", first_name: "Zarri-anne",
  email: "client@example.com", phone: "+17345550100", is_member: false, has_account: true, needs_waiver: false, needs_card: false,
  needs_intake: true, intake_kind: "facial", service_name: "Customized Facial — 60", service_category: "Facials",
  appointment_date: "2026-12-18", appointment_time: "16:30:00", provider: "Teresa Tyler", status: "confirmed", setup_nudges: [],
};
// Thursday Dec 17, 2026, 9:35 PM in Michigan.
const now = new Date("2026-12-18T02:35:00Z");

describe("spa set-up message wording (owner-approved)", () => {
  it("card saved and waiver signed: asks only for the intake", () => {
    const c = nudgeContent(base, now);
    expect(c.sms).toEqual({
      service: "Customized Facial", when: "tomorrow, Fri Dec 18 at 4:30 PM", steps: "complete your intake",
      link: "https://stormwellnessclub.com/portal/bookings?intake=4cfb88fa-0d58-4624-ab3c-edfdea899bf1",
    });
    expect(c.email.subject).toBe("Please complete your intake to hold your facial");
    expect(c.email.when).toBe("tomorrow, Friday, December 18 at 4:30 PM");
    expect(c.email.steps).toBe("complete your facial intake");
    expect(c.email.buttonLabel).toBe("Complete my intake");
    expect(c.sms.steps).not.toContain("card");
  });
  it("adds the waiver and the card only when they are missing", () => {
    expect(nudgeContent({ ...base, needs_waiver: true }, now).sms.steps).toBe("sign the waiver and complete your intake");
    expect(nudgeContent({ ...base, needs_waiver: true, needs_card: true }, now).sms.steps).toBe("sign the waiver, complete your intake and add a card on file");
  });
  it("card-only gap opens payment methods; members use the member area", () => {
    const cardOnly = { ...base, needs_intake: false, needs_card: true };
    expect(setupLink(cardOnly)).toBe("https://stormwellnessclub.com/portal/payment-methods");
    expect(setupLink({ ...cardOnly, is_member: true })).toBe("https://stormwellnessclub.com/member/payment-methods");
    expect(nudgeContent({ ...cardOnly, intake_kind: "massage" }, now).email.subject).toBe("Please add a card on file to hold your appointment");
  });
  it("client without an account is sent to create one with their email filled in", () => {
    const guest = { ...base, user_id: null, has_account: false, needs_waiver: true, needs_card: true };
    expect(setupLink(guest)).toContain("/auth?mode=signup&email=client%40example.com&redirect=");
    expect(missingLabels(guest)).toEqual(["Account", "Waiver", "Intake", "Card on file"]);
    expect(nudgeContent(guest, now).sms.steps).toBe("set up your account, sign the waiver, complete your intake and add a card on file");
  });
  it("nothing missing means nothing to send", () => {
    expect(hasMissing({ ...base, needs_intake: false })).toBe(false);
    expect(hasMissing(base)).toBe(true);
  });
  it("words the day in Michigan time", () => {
    expect(whenPhrases("2026-12-18", "16:30:00", new Date("2026-12-18T15:00:00Z")).short).toBe("today, Fri Dec 18 at 4:30 PM");
    expect(whenPhrases("2026-12-21", "10:00:00", now).short).toBe("on Mon Dec 21 at 10:00 AM");
    // 11:30 PM Thursday in Michigan is already Friday in UTC; it is still "tomorrow".
    expect(whenPhrases("2026-12-18", "16:30:00", new Date("2026-12-18T04:30:00Z")).short).toBe("tomorrow, Fri Dec 18 at 4:30 PM");
  });
  it("strips the length from the treatment name and tracks reminders per kind", () => {
    expect(serviceLabel("Sports Performance Massage — 90")).toBe("Sports Performance Massage");
    expect(serviceLabel("Fire & Ice Wrap")).toBe("Fire & Ice Wrap");
    const logged = { setup_nudges: [
      { at: "2026-12-17T01:00:00Z", kind: "48h" as const, missing: ["Intake"], email: true, sms: false },
      { at: "2026-12-18T01:00:00Z", kind: "owner_alert" as const, missing: ["Intake"], email: true, sms: true },
    ] };
    expect(nudgeLogged(logged, "48h")).toBe(true);
    expect(nudgeLogged(logged, "24h")).toBe(false);
    expect(lastClientNudge(logged)?.kind).toBe("48h");
  });
});
