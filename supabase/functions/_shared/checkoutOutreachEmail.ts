// Layout for unfinished-checkout follow-ups: logo, optional photograph, the owner's note, one button.
// Every word shown comes from the saved wording; nothing is added here.
import { BRAND } from "./campaignRender.ts";

const esc = (s: unknown) => String(s ?? "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const https = (u: unknown) => (/^https:\/\//i.test(String(u ?? "")) ? esc(u) : "");
const LOGO = "https://stormwellnessclub.com/storm-logo-gold.png";

export function checkoutOutreachHtml(p: { body: string; button: string; link: string; imageUrl?: string | null; imageAlt?: string | null }): string {
  const img = https(p.imageUrl);
  const href = https(p.link);
  const paragraphs = String(p.body ?? "").split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean)
    .map((x) => `<p style="margin:0 0 18px;">${esc(x).replace(/\n/g, "<br/>")}</p>`).join("");
  return `<html><body style="margin:0;background:#ffffff;">
<div style="font-family:Georgia,'Times New Roman',serif;max-width:600px;margin:0 auto;background:${BRAND.bg};">
  <div style="padding:30px 34px 22px;text-align:center;"><img src="${LOGO}" width="84" alt="Storm Wellness Club" style="display:inline-block;width:84px;height:auto;border:0;" /></div>
  ${img ? `<img src="${img}" alt="${esc(p.imageAlt)}" width="600" style="display:block;width:100%;height:auto;max-height:360px;object-fit:cover;border:0;" />` : ""}
  <div style="padding:34px 38px 10px;color:${BRAND.cream};line-height:1.8;font-size:16px;">${paragraphs}</div>
  ${href && p.button ? `<div style="padding:8px 38px 44px;"><a href="${href}" style="display:inline-block;background:${BRAND.gold};color:${BRAND.bg};padding:15px 34px;text-decoration:none;border-radius:3px;font-family:Arial,sans-serif;font-size:13px;letter-spacing:1.5px;">${esc(p.button)}</a></div>` : ""}
</div></body></html>`;
}
