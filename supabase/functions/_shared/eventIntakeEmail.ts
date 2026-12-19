// Email + text inviting a reserved guest to her private personalization form.
// Every word here is the owner's; change it only with her approval.
const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const LOGO = "https://stormwellnessclub.com/__l5e/assets-v1/1201a62d-f361-48cb-9c1a-54614886554c/storm-logo-dark-trim.png";
export const GUEST_FORM_SUBJECT = "A little preparation for Friday";
export const GUEST_FORM_BUTTON = "Personalize My Vision Board";
const PARAGRAPHS = [
  "We're getting everything ready for our evening together!",
  "We'll have an extensive collection of photographs, stickers, affirmations, quotes and creative materials available, as well as a printing station throughout the evening.",
  "If there is anything especially meaningful to you that you would love to include on your vision board, we would love to prepare it for you ahead of time.",
];
const CLOSING = "We look forward to spending this evening with you.";
const SIGNATURE = "Storm Wellness Club";

export const guestFormText = (link: string) =>
  `We're getting your materials ready for Friday! We'll have an extensive collection of images, stickers, quotes and a printing station available throughout the evening. If there's anything especially meaningful you'd like us to prepare for your vision board, share it with us here: ${link}\n\nStorm Wellness Club`;

export const guestFormPlainText = (link: string) =>
  [...PARAGRAPHS, `${GUEST_FORM_BUTTON}: ${link}`, CLOSING, SIGNATURE].join("\n\n");

export function guestFormEmailHtml(p: { link: string }): string {
  const para = (t: string) => `<p style="margin:0 0 20px;font:17px/1.75 Georgia,'Times New Roman',serif;color:#2c2118">${esc(t)}</p>`;
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(GUEST_FORM_SUBJECT)}</title></head>
<body style="margin:0;background:#ffffff">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff"><tr><td align="center" style="padding:40px 20px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px">
<tr><td align="center" style="padding-bottom:28px;border-bottom:1px solid #e8dfd0"><img src="${LOGO}" width="190" alt="Storm Wellness Club" style="display:block;width:190px;height:auto;border:0"></td></tr>
<tr><td style="padding:36px 4px 8px">${PARAGRAPHS.map(para).join("")}</td></tr>
<tr><td align="center" style="padding:12px 4px 36px"><a href="${esc(p.link)}" style="display:inline-block;background:#2c2118;color:#ffffff;text-decoration:none;font:13px/1 Arial,Helvetica,sans-serif;letter-spacing:2px;text-transform:uppercase;padding:18px 30px">${esc(GUEST_FORM_BUTTON)}</a></td></tr>
<tr><td style="padding:0 4px;border-top:1px solid #e8dfd0"><p style="margin:32px 0 6px;font:17px/1.75 Georgia,'Times New Roman',serif;color:#2c2118">${esc(CLOSING)}</p>
<p style="margin:0;font:italic 17px/1.75 Georgia,'Times New Roman',serif;color:#2c2118">${esc(SIGNATURE)}</p></td></tr>
</table></td></tr></table></body></html>`;
}
