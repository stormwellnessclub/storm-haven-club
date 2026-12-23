// @ts-nocheck -- Bun test runner types are not part of browser compilation.
import { describe, expect, it, mock } from "bun:test";
mock.module("@/integrations/supabase/client", () => ({ supabase: {} }));
const { intakeKindFor } = await import("@/hooks/useBodyWrapIntake");
const { spaServiceNeedsIntake, spaSetupText, spaSetupLinks } = await import("@/hooks/useSpaBooking");

describe("facial intake", () => {
  it("facials get the facial intake", () => {
    expect(intakeKindFor("Facials", "Klytia Signature Facial")).toBe("facial");
    expect(spaServiceNeedsIntake("Facials", "Klytia Signature Facial")).toBe(true);
  });
  it("massages keep the massage intake", () => {
    expect(intakeKindFor("Massage", "Signature Massage")).toBe("massage");
  });
});

describe("before-your-visit text", () => {
  const base = { service: "Facial", date: "Mon Dec 14", link: "https://x/a" };
  it("asks for a card when none is saved", () => {
    const t = spaSetupText({ ...base, isGuest: false, waiver: false, intake: false, card: true });
    expect(t).toContain("add a card on file");
    expect(t).not.toContain("waiver");
  });
  it("does not ask for a card when one is saved", () => {
    const t = spaSetupText({ ...base, isGuest: false, waiver: true, intake: true, card: false });
    expect(t).not.toContain("card");
    expect(t).toContain("sign the waiver and complete your intake");
  });
  it("sends nothing when no step is needed", () => {
    expect(spaSetupText({ ...base, isGuest: false, waiver: false, intake: false, card: false })).toBeNull();
  });
  it("gives a separate card link after the waiver link", () => {
    const t = spaSetupText({ ...base, isGuest: false, waiver: true, intake: false, card: true, cardLink: "https://x/card" });
    expect(t).toContain("Then add a card on file to hold your appointment: https://x/card");
  });
});

describe("which links the before-your-visit text carries", () => {
  const base = { confirm: true, isGuest: false, waiverPending: false, needsIntake: false, needsCard: false,
    setupUrlPath: null, bookingsPath: "/member/bookings", cardUrlPath: "/member/payment-methods", appointmentId: "a1" };
  it("sends the intake link when only the intake is missing", () => {
    const l = spaSetupLinks({ ...base, needsIntake: true });
    expect(l).toEqual({ main: "/member/bookings?intake=a1", card: null });
    const t = spaSetupText({ service: "Facial", date: "Wed Dec 23", isGuest: false, waiver: false, intake: true, card: false, link: `https://x${l.main}` });
    expect(t).toContain("please complete your intake here: https://x/member/bookings?intake=a1");
    expect(t).not.toContain("card");
    expect(t).not.toContain("waiver");
  });
  it("sends only the card link when only a card is missing", () => {
    expect(spaSetupLinks({ ...base, needsCard: true })).toEqual({ main: null, card: "/member/payment-methods" });
  });
  it("sends both when intake and card are missing", () => {
    expect(spaSetupLinks({ ...base, needsIntake: true, needsCard: true })).toEqual({ main: "/member/bookings?intake=a1", card: "/member/payment-methods" });
  });
  it("sends a guest the account set-up link only", () => {
    expect(spaSetupLinks({ ...base, isGuest: true, needsCard: true, needsIntake: true, setupUrlPath: "/auth?mode=signup" })).toEqual({ main: "/auth?mode=signup", card: null });
  });
  it("sends nothing when no step is open, or for a cancellation", () => {
    expect(spaSetupLinks(base)).toEqual({ main: null, card: null });
    expect(spaSetupLinks({ ...base, needsIntake: true, confirm: false })).toEqual({ main: null, card: null });
  });
});
