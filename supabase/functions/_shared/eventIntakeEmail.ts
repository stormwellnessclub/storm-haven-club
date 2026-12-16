// Email + text inviting a reserved guest to her private print-request form.
// Wording is the owner's; change it only with her approval.
const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const guestFormSubject = (eventTitle: string) => `${eventTitle}: your print requests`;

export const guestFormMessage = (eventTitle: string) =>
  `We will have lots of stickers, a printing station and plenty to work with at ${eventTitle}. If there is something specific and unique to you that you want ready when you arrive, tell us here.`;

export const guestFormText = (eventTitle: string, link: string) =>
  `We will have lots of stickers, a printing station and plenty to work with at ${eventTitle}. If there is something specific and unique to you that you want ready when you arrive, tell us here: ${link}`;

export function guestFormEmailHtml(p: { firstName: string; eventTitle: string; link: string }): string {
  const hello = p.firstName ? `<p style="margin:0 0 18px;font:16px/1.7 Georgia,serif;color:#3d2a1c">${esc(p.firstName)},</p>` : "";
  return `<!doctype html><html><body style="margin:0;background:#f3eee4">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3eee4"><tr><td align="center" style="padding:36px 20px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
<tr><td style="font:11px/1.4 Arial,sans-serif;letter-spacing:3px;text-transform:uppercase;color:#6e5a4a;padding-bottom:14px">Storm Wellness Club</td></tr>
<tr><td style="font:34px/1.1 Georgia,serif;color:#3d2a1c;padding-bottom:26px">${esc(p.eventTitle)}</td></tr>
<tr><td>${hello}<p style="margin:0 0 28px;font:16px/1.7 Georgia,serif;color:#3d2a1c">${esc(guestFormMessage(p.eventTitle))}</p></td></tr>
<tr><td><a href="${esc(p.link)}" style="display:inline-block;background:#3d2a1c;color:#f3eee4;text-decoration:none;font:12px/1 Arial,sans-serif;letter-spacing:2.5px;text-transform:uppercase;padding:17px 28px">Your print requests</a></td></tr>
<tr><td style="padding-top:36px;font:12px/1.6 Arial,sans-serif;color:#6e5a4a">Storm Wellness Club · 18340 Middlebelt Rd, Livonia, MI 48152</td></tr>
</table></td></tr></table></body></html>`;
}
