// @ts-nocheck -- Bun test runner types are not part of browser compilation.
import { describe, expect, it, mock } from "bun:test";
mock.module("@/integrations/supabase/client", () => ({ supabase: {} }));
const { intakeKindFor } = await import("@/hooks/useBodyWrapIntake");
const { spaServiceNeedsIntake, spaSetupText } = await import("@/hooks/useSpaBooking");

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
