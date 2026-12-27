/** Which requests a founder reply can answer, and what stops one from going out. Shared with the page and its tests. */
export type ReplyKind = "training" | "spa" | "private";
export const REPLY: Record<ReplyKind, { table: string; columns: string; subject: string }> = {
  training: { table: "training_requests", columns: "id,email,full_name,status,request_kind,request_status,converted_at", subject: "Your training question" },
  spa: { table: "spa_service_requests", columns: "id,email,name,status", subject: "Your request at Spa Aella" },
  private: { table: "private_event_requests", columns: "id,email,first_name,status", subject: "Your event at Storm Wellness Club" },
};
export const isKind = (k: unknown): k is ReplyKind => typeof k === "string" && Object.prototype.hasOwnProperty.call(REPLY, k);
export const MAX_WORDS = 3000;
/** The approved words, or why they can't be sent. A bracketed gap is a note to fill in, never something a client should read. */
export function checkWords(words: unknown): { words: string } | { problem: string } {
  const w = typeof words === "string" ? words.trim() : "";
  if (w.length < 20) return { problem: "That message is too short to send." };
  if (w.length > MAX_WORDS) return { problem: "That message is too long to send." };
  if (/\[[^\]]+\]/.test(w)) return { problem: "Fill in the part in [brackets] first." };
  return { words: w };
}
/** Only someone still waiting gets a reply, whatever the page was showing. */
export function stillWaiting(kind: ReplyKind, r: Record<string, unknown> | null): boolean {
  if (!r || r.status !== "new" || typeof r.email !== "string" || !r.email.includes("@")) return false;
  return kind !== "training" || (r.request_kind === "inquiry" && !r.converted_at && !["confirmed", "declined", "cancelled"].includes(String(r.request_status)));
}
export const firstName = (r: Record<string, unknown>) => String(r.first_name ?? r.full_name ?? r.name ?? "").trim().split(/\s+/)[0] || "there";
