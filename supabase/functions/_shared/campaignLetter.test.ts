import { describe, it, expect } from "vitest";
import { renderCampaignHtml } from "./campaignRender";

describe("owner letter formatting", () => {
  it("preserves supplied emphasis and signature line breaks without allowing HTML", () => {
    const html = renderCampaignHtml([{ type: "text", format: "letter", text: "**The 2027 Blueprint**\n\n*Design your year.*\n\nStorm\nFounder, Storm Wellness Club\n<script>" }]);
    expect(html).toContain("<strong>The 2027 Blueprint</strong>");
    expect(html).toContain("<em>Design your year.</em>");
    expect(html).toContain("Storm<br/>Founder, Storm Wellness Club<br/>&lt;script&gt;");
    expect(html).not.toContain("<script>");
  });
  it("leaves existing plain-text campaigns unchanged", () => {
    const html = renderCampaignHtml([{ type: "text", text: "**Keep literal**\nSame paragraph" }]);
    expect(html).toContain("**Keep literal**\nSame paragraph");
    expect(html).not.toContain("<strong>");
  });
});