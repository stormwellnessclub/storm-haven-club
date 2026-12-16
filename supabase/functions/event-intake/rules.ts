// Rules for the guest print-request form (no imports: shared with tests).
export const MAX_FILES = 10;
export const MAX_FILE_BYTES = 15 * 1024 * 1024;
export const MAX_LINKS = 10;
export const SIGNS = [
  "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
  "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces",
] as const;

export type IntakeFile = { path: string; name: string; size: number; type: string };

/** The form stops accepting changes at the cut-off. */
export function isClosed(closesAt: string | null | undefined, now: number): boolean {
  if (!closesAt) return true;
  return now >= new Date(closesAt).getTime();
}

/** Why a file cannot be added, or null when it can. */
export function fileBlockReason(existing: number, file: { type: string; size: number }): string | null {
  if (existing >= MAX_FILES) return `You can add up to ${MAX_FILES} files.`;
  if (!(file.type.startsWith("image/") || file.type === "application/pdf")) return "Please add a picture or a PDF.";
  if (!(file.size > 0) || file.size > MAX_FILE_BYTES) return "Each file can be up to 15 MB.";
  return null;
}

/** Only ordinary web links are kept. */
export function isWebLink(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

export function safeFileName(name: string): string {
  const clean = name.normalize("NFKD").replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^[-.]+/, "").slice(-80);
  return clean || "file";
}
