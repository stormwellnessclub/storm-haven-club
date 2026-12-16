import { describe, expect, it } from "vitest";
import { fileBlockReason, isClosed, isWebLink, MAX_FILES, safeFileName } from "./rules";

describe("guest print-request form rules", () => {
  it("closes at the cut-off and when no cut-off is set", () => {
    const cut = "2026-12-18T01:00:00Z";
    expect(isClosed(cut, new Date("2026-12-18T00:59:59Z").getTime())).toBe(false);
    expect(isClosed(cut, new Date("2026-12-18T01:00:00Z").getTime())).toBe(true);
    expect(isClosed(null, Date.now())).toBe(true);
  });
  it("accepts pictures and PDFs up to 15 MB, ten at most", () => {
    expect(fileBlockReason(0, { type: "image/jpeg", size: 1000 })).toBeNull();
    expect(fileBlockReason(0, { type: "application/pdf", size: 15 * 1024 * 1024 })).toBeNull();
    expect(fileBlockReason(0, { type: "application/zip", size: 1000 })).not.toBeNull();
    expect(fileBlockReason(0, { type: "image/png", size: 15 * 1024 * 1024 + 1 })).not.toBeNull();
    expect(fileBlockReason(MAX_FILES, { type: "image/png", size: 1000 })).not.toBeNull();
  });
  it("keeps only ordinary web links", () => {
    expect(isWebLink("https://pin.it/abc")).toBe(true);
    expect(isWebLink("javascript:alert(1)")).toBe(false);
    expect(isWebLink("not a link")).toBe(false);
  });
  it("makes file names safe for storage", () => {
    expect(safeFileName("../my photo (1).jpg")).toBe("my-photo-1-.jpg");
  });
});
