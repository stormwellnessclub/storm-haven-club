// Pure, shared email renderer. Drafts are not approval or sending instructions.
export type WelcomeChapter = "classes" | "training" | "gym" | "recovery" | "spa" | "cafe";
export interface WelcomeSection {
  key: WelcomeChapter;
  heading: string;
  body: string;
  image: string;
  alt: string;
}
export interface WelcomeDraft {
  subject: string;
  name: string;
  tier: string;
  letter: string;
  arrival: string;
  sections: WelcomeSection[];
  preparation: string;
  nextStep: string;
  nextStepUrl: string;
}
export interface WelcomeImages {
  logo: string;
  lobby: string;
  classes: string;
  training: string;
  gym: string;
  recovery: string;
  spa: string;
  cafe: string;
}
export interface WelcomePreferences {
  name: string;
  tier: string;
  services: string[];
  goals: string[];
}
export type WelcomeActivation =
  | { mode: "choose"; deadline: string }
  | { mode: "locked"; startDate: string }
  | { mode: "active" };

// Only owner-visible selected answers are used. Free-text health/lifestyle answers,
// payments, contact details and private notes are deliberately not accepted here.
export function welcomeChapters(services: string[]): WelcomeChapter[] {
  const chapters: WelcomeChapter[] = [];
  const choices = new Set(services.map((s) => s.trim().toLowerCase()));
  if (choices.has("fitness classes")) chapters.push("classes");
  if (choices.has("personal training")) chapters.push("training");
  if (choices.has("open gym")) chapters.push("gym");
  if (choices.has("spa services")) chapters.push("spa");
  if (!chapters.length) chapters.push("gym", "recovery");
  if (chapters.length < 3) chapters.push("cafe");
  return chapters.slice(0, 3);
}

const chapters: Record<WelcomeChapter, { heading: string; body: string; alt: string }> = {
  classes: {
    heading: "Find your place in the studio",
    body: "Picture a class as the anchor of your visit. Explore Reformer, cycling or aerobics, choose a time that fits your week, and arrive ready to be guided. Reserve your class in advance and bring grip socks.",
    alt: "Reformer studio at Storm Wellness Club",
  },
  training: {
    heading: "Make room for focused work",
    body: "If personal training is part of what brought you here, begin by talking with the team about your goals and the training options. Sessions are arranged separately; your first visit can be the start of that conversation.",
    alt: "Training floor at Storm Wellness Club",
  },
  gym: {
    heading: "Move at your own pace",
    body: "Get familiar with the gym floor, find the equipment you want to use, and make space for a routine you can return to. The team can help you find your way around on your first visit.",
    alt: "Gym floor at Storm Wellness Club",
  },
  recovery: {
    heading: "Leave room for recovery",
    body: "Your visit does not have to end with your workout. Ask the team to introduce you to the recovery spaces and explain the access and booking options for your membership.",
    alt: "Salt room at Storm Wellness Club",
  },
  spa: {
    heading: "A different pace at Spa Aella",
    body: "Take a look inside Spa Aella and explore the treatments that interest you. If you would like a treatment as part of a visit, arrange it in advance; appointments are booked separately.",
    alt: "Entrance to Spa Aella at Storm Wellness Club",
  },
  cafe: {
    heading: "Stay a little longer",
    body: "A stop at Storm Wellness Café can be the easy finish to your visit: time for a coffee or smoothie before you head back into your day. Café purchases are separate from membership.",
    alt: "Storm Wellness Café interior",
  },
};

export function createWelcomeDraft(
  preferences: WelcomePreferences,
  images: WelcomeImages,
  activation: WelcomeActivation,
): WelcomeDraft {
  const keys = welcomeChapters(preferences.services);
  const goals = new Set(preferences.goals.map((s) => s.trim().toLowerCase()));
  const focus = goals.has("improved flexibility") ? "making movement and flexibility part of your week"
    : goals.has("muscle gain") ? "building strength through a consistent routine"
    : keys.includes("classes") ? "making movement a regular part of your week"
    : keys.includes("training") ? "building a more intentional training routine"
    : keys.includes("spa") ? "making time for care alongside your daily routine"
    : "finding a routine that fits your life";
  const preparation = activation.mode === "choose"
    ? `Sign in using the email address from your application and choose your membership start date by ${activation.deadline}. Review and sign your Membership Agreement in Waivers & Agreements, and follow the remaining setup steps shown in your account.`
    : activation.mode === "locked"
    ? `Your membership start date is ${activation.startDate}. Sign in using the email address from your application, review and sign your Membership Agreement in Waivers & Agreements, and follow the remaining setup steps shown in your account.`
    : "Your membership is active. Sign in to your member account to review your membership details, benefits and bookings before your first visit.";
  return {
    subject: "Welcome to Storm Wellness Club",
    name: preferences.name,
    tier: preferences.tier,
    letter: `Your application has been approved, and we are happy to welcome you to Storm Wellness Club.\n\nWith your interest in ${focus}, we wanted to give you a first look at how your time here could feel. There is no need to fit everything into one visit. Start with what matters to you, get to know the spaces, and build from there.\n\nBelow is a little of what you can look forward to as you settle in.`,
    arrival: "When you come in for your first visit, introduce yourself at reception. We will welcome you, show you around, and help you get familiar with the club before you begin.",
    sections: keys.map((key) => ({ key, ...chapters[key], image: images[key] })),
    preparation,
    nextStep: activation.mode === "choose" ? "Choose your start date" : "Open your member account",
    nextStepUrl: "https://stormwellnessclub.com/auth",
  };
}

export function escapeWelcomeText(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function safeUrl(value: string): string {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? escapeWelcomeText(url.href) : "";
  } catch { return ""; }
}
const palette = { paper: "#faf7f2", ink: "#342a24", muted: "#706259", line: "#d8cec3", brown: "#49382d" };
const paragraph = `margin:0 0 20px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.8;color:${palette.ink};`;
function paragraphs(value: string) {
  return value.split(/\n\s*\n/).filter((p) => p.trim()).map((p) => `<p style="${paragraph}">${escapeWelcomeText(p).replace(/\n/g, "<br>")}</p>`).join("");
}
function image(url: string, alt: string, height: number) {
  return `<img src="${safeUrl(url)}" alt="${escapeWelcomeText(alt)}" width="680" height="${height}" style="display:block;width:100%;height:${height}px;object-fit:cover;border:0;">`;
}
// Inline styles and presentation tables work without scripts, external CSS or images.
// The established send service adds its own required footer and tracking on send.
export function renderMemberWelcome(draft: WelcomeDraft, images: WelcomeImages): string {
  const sectionRows = draft.sections.map((s, i) => `<tr><td>${image(s.image, s.alt, 300)}</td></tr><tr><td style="padding:32px 36px 40px;"><p style="${paragraph}font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${palette.muted};margin-bottom:12px;">0${i + 2} / Your time here</p><h2 style="font-family:Georgia,serif;font-size:32px;line-height:1.15;font-weight:normal;margin:0 0 20px;">${escapeWelcomeText(s.heading)}</h2>${paragraphs(s.body)}</td></tr>`).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeWelcomeText(draft.subject)}</title></head><body style="margin:0;padding:0;background:${palette.paper};color:${palette.ink};"><div style="display:none;max-height:0;overflow:hidden;">A personal welcome and a first look at your time at Storm Wellness Club.</div><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${palette.paper};"><tr><td align="center"><table role="presentation" width="680" cellspacing="0" cellpadding="0" style="width:100%;max-width:680px;margin:0 auto;">
    <tr><td align="center" style="padding:36px 24px 26px;border-bottom:1px solid ${palette.line};"><img src="${safeUrl(images.logo)}" alt="Storm Wellness Club" width="180" style="display:block;width:180px;max-width:100%;height:auto;"></td></tr>
    <tr><td style="padding:44px 36px 28px;"><p style="${paragraph}font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${palette.muted};">Your membership / ${escapeWelcomeText(draft.tier)}</p><h1 style="font-family:Georgia,serif;font-size:46px;line-height:1.1;font-weight:normal;margin:0 0 28px;">Welcome, ${escapeWelcomeText(draft.name)}.</h1>${paragraphs(draft.letter)}</td></tr>
    <tr><td>${image(images.lobby, "Lobby at Storm Wellness Club", 340)}</td></tr>
    <tr><td style="padding:32px 36px 40px;"><p style="${paragraph}font-size:11px;letter-spacing:2px;text-transform:uppercase;color:${palette.muted};margin-bottom:12px;">01 / Arriving</p><h2 style="font-family:Georgia,serif;font-size:32px;font-weight:normal;margin:0 0 20px;">Your first time through the doors</h2>${paragraphs(draft.arrival)}</td></tr>
    ${sectionRows}
    <tr><td style="padding:36px;background:${palette.brown};color:${palette.paper};"><h2 style="font-family:Georgia,serif;font-size:30px;font-weight:normal;margin:0 0 20px;">Before you come in</h2><p style="${paragraph}color:${palette.paper};">${escapeWelcomeText(draft.preparation)}</p><p style="${paragraph}color:${palette.paper};font-size:14px;">Your account shows your membership benefits. Check booking requirements and pricing for any classes, treatments or services you choose.</p><table role="presentation" cellspacing="0" cellpadding="0"><tr><td style="background:${palette.paper};"><a href="${safeUrl(draft.nextStepUrl)}" style="display:inline-block;padding:16px 24px;font:14px Arial,sans-serif;font-weight:bold;color:${palette.brown};text-decoration:none;">${escapeWelcomeText(draft.nextStep)}</a></td></tr></table></td></tr>
    <tr><td style="padding:38px 36px 48px;">${paragraphs("We look forward to welcoming you inside.\n\nThe Storm Wellness Club Team")}<p style="${paragraph}font-size:12px;color:${palette.muted};margin:0;">Storm Wellness Club · Livonia, Michigan</p></td></tr>
    </table></td></tr></table></body></html>`;
}