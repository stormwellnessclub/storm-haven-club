import { describe, expect, it } from "vitest";
import { fileBlockReason, isClosed, isDirectImageLink, isHeic, isLinkExpired, ownsPath, printCopyBlockReason, safeFileName } from "./rules";

describe("guest personalization form rules", () => {
  it("closes at the deadline and when no deadline is set", () => {
    const cut = "2026-12-18T01:00:00Z";
    expect(isClosed(cut, new Date("2026-12-18T00:59:59Z").getTime())).toBe(false);
    expect(isClosed(cut, new Date("2026-12-18T01:00:00Z").getTime())).toBe(true);
    expect(isClosed(null, Date.now())).toBe(true);
  });
  it("keeps Blueprint guest forms open after midnight until 10 AM Detroit on December 18", () => {
    const cut = "2026-12-18T15:00:00Z";
    expect(isClosed(cut, Date.parse("2026-12-18T05:00:00Z"))).toBe(false);
    expect(isClosed(cut, Date.parse("2026-12-18T14:59:59Z"))).toBe(false);
    expect(isClosed(cut, Date.parse(cut))).toBe(true);
    expect(isClosed(cut, Date.parse("2026-12-18T15:00:01Z"))).toBe(true);
  });
  it("stops a private link a week after the event", () => {
    const start = "2026-12-18T22:30:00Z";
    expect(isLinkExpired(start, new Date("2026-12-25T22:00:00Z").getTime())).toBe(false);
    expect(isLinkExpired(start, new Date("2026-12-25T23:00:00Z").getTime())).toBe(true);
  });
  it("accepts JPEG, PNG and HEIC images up to the event's limit (five to start)", () => {
    expect(fileBlockReason(0, 5, { type: "image/jpeg", size: 1000 })).toBeNull();
    expect(fileBlockReason(4, 5, { type: "image/png", size: 25 * 1024 * 1024 })).toBeNull();
    expect(fileBlockReason(0, 5, { type: "image/heic", size: 1000 })).toBeNull();
    expect(fileBlockReason(5, 5, { type: "image/png", size: 1000 })).not.toBeNull();
    expect(fileBlockReason(5, 6, { type: "image/png", size: 1000 })).toBeNull();
    expect(fileBlockReason(0, 5, { type: "application/pdf", size: 1000 })).not.toBeNull();
    expect(fileBlockReason(0, 5, { type: "image/png", size: 25 * 1024 * 1024 + 1 })).not.toBeNull();
  });
  it("recognises HEIC photographs and takes only a JPEG as their print copy", () => {
    expect(isHeic({ type: "", name: "IMG_0412.HEIC" })).toBe(true);
    expect(isHeic({ type: "image/jpeg", name: "a.jpg" })).toBe(false);
    expect(printCopyBlockReason({ type: "image/jpeg", size: 10 })).toBeNull();
    expect(printCopyBlockReason({ type: "image/png", size: 10 })).not.toBeNull();
  });
  it("keeps only direct JPEG or PNG links, not Pinterest or Instagram posts", () => {
    expect(isDirectImageLink("https://example.com/photos/beach.jpg")).toBe(true);
    expect(isDirectImageLink("https://example.com/a.PNG?size=large")).toBe(true);
    expect(isDirectImageLink("https://www.pinterest.com/pin/123/")).toBe(false);
    expect(isDirectImageLink("https://i.pinimg.com/originals/a.jpg")).toBe(true);
    expect(isDirectImageLink("https://www.instagram.com/p/abc.jpg")).toBe(false);
    expect(isDirectImageLink("https://example.com/page")).toBe(false);
    expect(isDirectImageLink("javascript:alert(1)//a.jpg")).toBe(false);
  });
  it("keeps a guest inside her own folder", () => {
    expect(ownsPath("form-a", "form-a/x.jpg")).toBe(true);
    expect(ownsPath("form-a", "form-b/x.jpg")).toBe(false);
    expect(ownsPath("form-a", "form-a/../form-b/x.jpg")).toBe(false);
    expect(ownsPath("form-a", "form-a/print/x.jpg", true)).toBe(true);
    expect(ownsPath("form-a", "form-a/x.jpg", true)).toBe(false);
  });
  it("makes file names safe for storage", () => {
    expect(safeFileName("../my photo (1).jpg")).toBe("my-photo-1-.jpg");
  });
});
