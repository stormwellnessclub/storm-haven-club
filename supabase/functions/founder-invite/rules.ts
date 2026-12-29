// Rules for the assistant's invitation. The link carries a secret; only its fingerprint is ever stored.
export const TOKEN = /^[0-9a-f]{64}$/;
const hex = (b: ArrayBuffer | Uint8Array) => Array.from(b instanceof Uint8Array ? b : new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");
export const newToken = () => hex(crypto.getRandomValues(new Uint8Array(32)));
export const fingerprint = async (token: string) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)));

export function checkPerson(name: unknown, email: unknown): { name: string; email: string } | { problem: string } {
  const n = typeof name === "string" ? name.trim().replace(/\s+/g, " ") : "", e = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (!n || n.length > 120) return { problem: "Add their name." };
  if (e.length > 255 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return { problem: "That email address doesn’t look right." };
  return { name: n, email: e };
}
export function checkPassword(p: unknown): string | null {
  if (typeof p !== "string" || p.length < 10) return "Use at least 10 characters.";
  return p.length > 72 ? "Use 72 characters or fewer." : null;
}
/** Words from the sign-in service, made plain. */
export const passwordProblem = (raw: string) => (/weak|pwned|easy to guess|leaked/i.test(raw) ? "That password is too common or has been in a data leak. Pick a longer one only you would know." : "Your account couldn’t be made. Try again in a minute.");
