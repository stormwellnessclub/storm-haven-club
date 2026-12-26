import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { cardLinkSummary } from "./CardLinkStatus";

const base = { status: "initiated", sent_at: "2026-12-23T01:16:47Z", completed_at: null, card_brand: null, card_last4: null, decline_code: null, decline_message: null };
describe("emailed card link result", () => {
  it("shows waiting until the client saves a card", () => {
    expect(cardLinkSummary(base).tone).toBe("waiting");
  });
  it("shows the saved card", () => {
    expect(cardLinkSummary({ ...base, status: "succeeded", card_brand: "visa", card_last4: "4242" })).toEqual({ tone: "saved", text: "Card saved (visa ending 4242)" });
  });
  it("shows a decline with the bank's reason and that nothing was charged", () => {
    const s = cardLinkSummary({ ...base, status: "failed", decline_code: "invalid_account", decline_message: "The card cannot be used." });
    expect(s.tone).toBe("declined");
    expect(s.text).toContain("nothing was charged");
    expect(s.text).toContain("The card cannot be used.");
  });
});
