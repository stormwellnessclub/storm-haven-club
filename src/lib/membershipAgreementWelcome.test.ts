import { describe, expect, it } from "vitest";
import { createWelcomeDraft, renderMemberWelcome, welcomeChapters, type WelcomeImages } from "../../supabase/functions/_shared/memberWelcome";
const images = Object.fromEntries(["logo", "lobby", "classes", "training", "gym", "recovery", "spa", "cafe"].map((k) => [k, `https://stormwellnessclub.com/${k}.jpg`])) as unknown as WelcomeImages;
const preferences = { name: "Alex", tier: "Gold", services: ["Fitness Classes"], goals: [] };
describe("review-only welcome personalization", () => {
  it("keeps the applicant's explicit class interest and does not invent training or spa preferences", () => {
    expect(welcomeChapters(["Fitness Classes"])).toEqual(["classes", "cafe"]);
  });
  it("uses separately selected training and gym interests without duplicates", () => {
    expect(welcomeChapters(["Personal Training", "Open Gym", "Open Gym"])).toEqual(["training", "gym", "cafe"]);
  });
  it("provides a general introduction when no historical interests are recorded", () => {
    expect(welcomeChapters([])).toEqual(["gym", "recovery", "cafe"]);
  });
  it("ignores unapproved and free-text service values rather than interpreting private answers", () => {
    expect(welcomeChapters(["<script>health answer</script>"])).toEqual(welcomeChapters([]));
  });
  it("limits the suggested visit to three sections while retaining explicit interests", () => {
    expect(welcomeChapters(["Fitness Classes", "Personal Training", "Open Gym", "Spa Services"])).toEqual(["classes", "training", "gym"]);
  });
  it("escapes editable text so a preview cannot run scripts or inject links", () => {
    const draft = createWelcomeDraft(preferences, images, { mode: "active" });
    draft.letter = '<script>alert(1)</script><a href="https://evil.test">link</a>';
    const html = renderMemberWelcome(draft, images);
    expect(html).not.toContain("<script>");
    expect(html).not.toContain('<a href="https://evil.test">');
    expect(html).toContain("&lt;script&gt;");
  });
  it("rejects executable image and next-step URL protocols", () => {
    const draft = createWelcomeDraft(preferences, images, { mode: "active" });
    draft.nextStepUrl = "javascript:alert(1)";
    draft.sections[0].image = "javascript:alert(2)";
    const html = renderMemberWelcome(draft, images);
    expect(html).not.toContain("javascript:");
  });
  it("does not mutate recorded application preferences while creating or editing a draft", () => {
    const input = structuredClone(preferences);
    const before = structuredClone(input);
    const draft = createWelcomeDraft(input, images, { mode: "choose", deadline: "January 4, 2027" });
    draft.name = "Edited";
    draft.sections[0].heading = "Edited";
    expect(input).toEqual(before);
    expect(createWelcomeDraft(input, images, { mode: "active" }).sections[0].heading).not.toBe("Edited");
  });
});