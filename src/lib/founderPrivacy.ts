import type { PrivateItem } from "@/lib/founder";
import type { Life } from "@/lib/founderOffice";

/** Calendar privacy, in the owner's words. The database (migration 0317) decides; this only names and previews the same rule. */
export type SeeLevel = "private" | "busy" | "limited" | "shared" | "collab";
export type ShowPart = "title" | "kind" | "note";
export type TimeKind = Life | "teaching" | "client" | "shift" | "attending";
export type CalendarRule = { life: TimeKind; level: SeeLevel; hidden: boolean };
export type Series = { id: string; visibility: SeeLevel | null; share_show: ShowPart[]; share_words: string | null };
export type OpenTime = { id: string; day: string; start_time: string; end_time: string; note: string | null };
export type SeenEntry = { id: string | null; level: Exclude<SeeLevel, "private">; day: string; start: number | null; end: number | null; title: string; note: string | null };
export type SeenTime = { id: string; day: string; start: number; end: number; note: string | null };
export type Proposal = { id: string; title: string; note: string | null; day: string; start: number; minutes: number; status: "waiting" | "accepted" | "declined" | "withdrawn"; answer: string | null; change: boolean; created_at: string };
export type SeenCalendar = { open: boolean; entries: SeenEntry[]; times: SeenTime[]; proposals: Proposal[] };

export const LEVELS: { key: SeeLevel; name: string; about: string }[] = [
  { key: "private", name: "Completely private", about: "They see nothing. If they ask for that time, it is only unavailable." },
  { key: "busy", name: "Busy only", about: "They see that you are unavailable from start to end, with no details." },
  { key: "limited", name: "Limited details", about: "They see the time and only what you choose." },
  { key: "shared", name: "Shared", about: "They see the name, the time and your note." },
  { key: "collab", name: "Collaborative", about: "They see it all, and can change the name, the note, the day and the time." },
];
export const levelName = (l: SeeLevel) => LEVELS.find((x) => x.key === l)!.name;
export const TIME_KINDS: { key: TimeKind; name: string; levels: SeeLevel[] }[] = [
  { key: "office", name: "Office work and meetings", levels: ["private", "busy", "limited", "shared", "collab"] }, { key: "content", name: "Making content", levels: ["private", "busy", "limited", "shared", "collab"] },
  { key: "training", name: "My own training", levels: ["private", "busy", "limited", "shared", "collab"] }, { key: "protected", name: "Protected time", levels: ["private", "busy"] }, { key: "personal", name: "Personal", levels: ["private", "busy"] },
  { key: "teaching", name: "Classes I teach", levels: ["private", "busy", "limited"] }, { key: "client", name: "My training clients", levels: ["private", "busy", "limited"] }, { key: "shift", name: "My shifts", levels: ["private", "busy", "limited"] },
  { key: "attending", name: "Classes and treatments I booked for myself", levels: ["private", "busy"] },
];
export const LIMITED_CLUB: Partial<Record<TimeKind, string>> = { teaching: "They see the class name", client: "They see “With a client”, never who", shift: "They see “On shift”" };

/** What one entry shows now, and where that choice came from. */
export function seenAs(x: Pick<PrivateItem, "life" | "visibility" | "series_id">, rules: CalendarRule[], series: Series[]): { level: SeeLevel; from: "hidden" | "entry" | "series" | "kind" } {
  const r = rules.find((y) => y.life === (x.life ?? "office")), s = x.series_id ? series.find((y) => y.id === x.series_id) : undefined;
  if (r?.hidden) return { level: "private", from: "hidden" };
  if (x.visibility) return { level: x.visibility, from: "entry" };
  if (s?.visibility) return { level: s.visibility, from: "series" };
  return { level: r?.level ?? "private", from: "kind" };
}
/** Free time turned into times to share. Rounded in to whole hours, so a shared time never shows where something hidden begins or ends. */
export const timesToShare = (free: { start: number; end: number }[]) => free.map((x) => ({ start: Math.ceil(x.start / 60) * 60, end: Math.floor(x.end / 60) * 60 })).filter((x) => x.end - x.start >= 60);

/** The answer to asking for a time. It is the same whatever the reason. */
export const ASKED: Record<"taken" | "limit", string> = { taken: "That time is unavailable. Try another.", limit: "That is all the times you can try for now. Write to Storm and settle it together." };
