// Email + text for someone who started reserving an event place and did not finish.
// Wording is the owner's; change it only with her approval.
const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const checkoutReminderSubject = (eventTitle: string) => `${eventTitle}: your place is not reserved yet`;

export const checkoutReminderMessage = (eventTitle: string, day: string) =>
  `You started reserving your place at ${eventTitle} on ${day}, and the reservation was not completed. Your place is not held until it is.`;

export const checkoutReminderText = (eventTitle: string, day: string, link: string) =>
  `Storm Wellness Club: you started reserving your place at ${eventTitle} on ${day}, and the reservation was not completed. Reserve your place: ${link}`;

export function checkoutReminderEmailHtml(p: { firstName: string; eventTitle: string; day: string; link: string }): string {
  const hello = p.firstName ? `<p style="margin:0 0 18px;font:16px/1.7 Georgia,serif;color:#3d2a1c">${esc(p.firstName)},</p>` : "";
  return `<!doctype html><html><body style="margin:0;background:#f3eee4">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3eee4"><tr><td align="center" style="padding:36px 20px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
<tr><td style="font:11px/1.4 Arial,sans-serif;letter-spacing:3px;text-transform:uppercase;color:#6e5a4a;padding-bottom:14px">Storm Wellness Club</td></tr>
<tr><td style="font:34px/1.1 Georgia,serif;color:#3d2a1c;padding-bottom:26px">${esc(p.eventTitle)}</td></tr>
<tr><td>${hello}<p style="margin:0 0 28px;font:16px/1.7 Georgia,serif;color:#3d2a1c">${esc(checkoutReminderMessage(p.eventTitle, p.day))}</p></td></tr>
<tr><td style="padding-bottom:36px"><a href="${esc(p.link)}" style="display:inline-block;background:#3d2a1c;color:#f3eee4;text-decoration:none;font:12px/1 Arial,sans-serif;letter-spacing:2.5px;text-transform:uppercase;padding:17px 28px">Reserve your place</a></td></tr>
</table></td></tr></table></body></html>`;
}
