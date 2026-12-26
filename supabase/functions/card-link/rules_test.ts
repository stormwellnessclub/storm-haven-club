import { assertEquals, assertNotEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { cardLinkText, cardLinkUrl, cardLinkWording, hashToken, newToken, openDecision, sendDecision } from "./rules.ts";

Deno.test("reminder uses the owner's exact approved wording", () => {
  assertEquals(cardLinkWording("Nadeen"), "Hi Nadeen, please add a card on file for your personal training payments using the secure link below. Thank you, Storm Wellness Club.");
  assertEquals(cardLinkText("Nadeen", "https://x/y"), "Hi Nadeen, please add a card on file for your personal training payments using the secure link below. Thank you, Storm Wellness Club.\nhttps://x/y");
});

Deno.test("a reminder can go out only once", () => {
  const at = "2026-12-26T15:00:00Z";
  const now = new Date("2026-12-26T15:00:05Z");
  assertEquals(sendDecision({ claimed_at: null, completed_at: null, send_at: at }, now), "send");
  assertEquals(sendDecision({ claimed_at: "2026-12-26T15:00:01Z", completed_at: null, send_at: at }, now), "already_sent");
  assertEquals(sendDecision({ claimed_at: null, completed_at: "2026-12-26T14:00:00Z", send_at: at }, now), "finished");
  assertEquals(sendDecision(null, now), "missing");
});

Deno.test("a reminder never goes out hours before its time", () => {
  assertEquals(sendDecision({ claimed_at: null, completed_at: null, send_at: "2026-12-26T15:00:00Z" }, new Date("2026-12-26T09:40:00Z")), "too_early");
});

Deno.test("a link opens a card page only for the Stripe record stored with it", () => {
  assertEquals(openDecision({ stripe_customer_id: "cus_V1u1ZZZtNAWmlI", completed_at: null }), { go: "stripe", customer: "cus_V1u1ZZZtNAWmlI" });
  assertEquals(openDecision(null), { go: "invalid" });
  assertEquals(openDecision({ stripe_customer_id: "someone", completed_at: null }), { go: "invalid" });
  assertEquals(openDecision({ stripe_customer_id: "cus_V1u1ZZZtNAWmlI", completed_at: "2026-12-26T16:00:00Z" }), { go: "done" });
});

Deno.test("links are private: random, and stored only as a fingerprint", async () => {
  const a = newToken(), b = newToken();
  assertNotEquals(a, b);
  assertEquals(a.length, 48);
  assertNotEquals(await hashToken(a), a);
  assertEquals(await hashToken(a), await hashToken(a));
  assertEquals(cardLinkUrl(a), `https://stormwellnessclub.com/add-card?t=${a}`);
});
