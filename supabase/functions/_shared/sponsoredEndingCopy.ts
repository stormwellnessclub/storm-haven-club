import { formatLongDate } from "./renewalReminders.ts";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** The email a sponsored member gets 30 days before their sponsored membership ends. */
export function sponsoredEndingCopy(d: { first_name?: string | null; end_date: string; invite_token?: string | null }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.end_date ?? "")) throw new Error("A sponsored ending email needs the end date.");
  const date = formatLongDate(d.end_date);
  const applyUrl = d.invite_token && UUID.test(d.invite_token) ? `https://stormwellnessclub.com/apply?invite=${d.invite_token.toLowerCase()}` : null;
  return {
    subject: "Your sponsored membership at Storm",
    greeting: `Dear ${esc((d.first_name ?? "").trim() || "Member")},`,
    paragraphs: [
      `Your sponsored membership at Storm Wellness Club runs through <strong>${date}</strong>. Your benefits continue through that day, and the membership then ends on its own. You do not need to do anything, and you will not be charged.`,
      applyUrl
        ? "If you would like to stay with us, you are welcome to apply to renew with your private link below. Our team reviews each application, and a new membership begins only once it is approved."
        : "If you would like to talk about continuing your membership, reply to this email and our team will help you.",
    ],
    applyUrl,
    button: "Apply to Renew",
  };
}
