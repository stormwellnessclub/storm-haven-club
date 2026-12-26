// Rules for the guest personalization form (no imports: shared with tests).
export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const LINK_ACTIVE_DAYS_AFTER_EVENT = 7;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/heic", "image/heif"];

/** Original file plus, for HEIC photographs, a JPEG copy made for printing and previews. */
export type IntakeFile = { path: string; name: string; size: number; type: string; print_path?: string | null };
export type IntakeLimits = { maxImages: number; maxLinks: number };

/** The form stops accepting changes at the preparation deadline. */
export function isClosed(closesAt: string | null | undefined, now: number): boolean {
  if (!closesAt) return true;
  return now >= new Date(closesAt).getTime();
}

/** A guest's private link stops working a week after the event. */
export function isLinkExpired(startsAt: string | null | undefined, now: number): boolean {
  if (!startsAt) return false;
  return now > new Date(startsAt).getTime() + LINK_ACTIVE_DAYS_AFTER_EVENT * 86_400_000;
}

export function isHeic(file: { type: string; name?: string }): boolean {
  return /^image\/hei[cf]$/i.test(file.type) || /\.hei[cf]$/i.test(file.name ?? "");
}

/** Why an image cannot be added, or null when it can. */
export function fileBlockReason(existing: number, maxImages: number, file: { type: string; size: number }): string | null {
  if (existing >= maxImages) return `You can add up to ${maxImages} images.`;
  if (!IMAGE_TYPES.includes(file.type.toLowerCase())) return "Please add a JPEG, PNG or HEIC image.";
  if (!(file.size > 0) || file.size > MAX_FILE_BYTES) return "Each image can be up to 25 MB.";
  return null;
}

/** The JPEG copy made from a HEIC photograph. */
export function printCopyBlockReason(file: { type: string; size: number }): string | null {
  if (file.type.toLowerCase() !== "image/jpeg") return "The print copy must be a JPEG.";
  if (!(file.size > 0) || file.size > MAX_FILE_BYTES) return "Each image can be up to 25 MB.";
  return null;
}

/** Only direct links to a JPEG or PNG image are kept; social posts and pages are not. */
export function isDirectImageLink(value: string): boolean {
  try {
    const u = new URL(value);
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    if (/(^|\.)(pinterest\.[a-z.]+|pin\.it|instagram\.com|instagr\.am)$/i.test(u.hostname)) return false;
    return /\.(jpe?g|png)$/i.test(u.pathname);
  } catch {
    return false;
  }
}

export function safeFileName(name: string): string {
  const clean = name.normalize("NFKD").replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^[-.]+/, "").slice(-80);
  return clean || "file";
}

/** A path is this guest's own when it sits directly in her folder, or in its print-copy folder. */
export function ownsPath(formId: string, path: string, printCopy = false): boolean {
  const prefix = printCopy ? `${formId}/print/` : `${formId}/`;
  if (!path.startsWith(prefix) || path.includes("..")) return false;
  return !path.slice(prefix.length).includes("/");
}

/** The twelve signs a guest can pick for the horoscope question. */
export const HOROSCOPE_SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"] as const;
