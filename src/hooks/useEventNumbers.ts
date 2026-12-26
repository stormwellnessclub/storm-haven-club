import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { readSocietyRoundAttendance } from "@/hooks/useSocietyRoundAttendance";
import type { Founder } from "@/hooks/useFounder";
import { detroitParts, type ClubEvent, type EventNumbers } from "@/lib/founder";
import { NEXT_BOOK_VOTE_CLOSES_AT, NEXT_BOOK_VOTE_SLUG, NEXT_ROUND, SOCIETY_BOOKS, SOCIETY_ROUNDS } from "@/lib/societyBooks";
import { isGoing, isUnanswered, summarizeAttendance } from "@/lib/societyRoundAttendance";

const db = supabase as any;
const titleOf = (key?: string | null) => SOCIETY_BOOKS.find((b) => b.key === key)?.title.split(":")[0] ?? null;
async function count(q: PromiseLike<{ count: number | null; error: unknown }>) { const { count: n, error } = await q; if (error) throw error; return n ?? 0; }

async function societyNumbers(id: string, round: string, names: boolean): Promise<EventNumbers> {
  const { rows } = await readSocietyRoundAttendance({ roundKey: round, eventId: id });
  const s = summarizeAttendance(rows), cannot = rows.filter((r) => r.status === "no").length;
  const out: EventNumbers = { going: s.totalGoing, cannot, waiting: rows.length - s.totalGoing - cannot, book: titleOf(SOCIETY_ROUNDS.find((r) => r.key === round)?.bookKey) };
  if (names) { const l = (ok: (s: (typeof rows)[number]["status"]) => boolean) => rows.filter((r) => ok(r.status)).map((r) => r.name); out.people = { going: l(isGoing), waiting: l((x) => isUnanswered(x) || x === "maybe"), cannot: l((x) => x === "no") }; }
  if (round === NEXT_ROUND.key && !out.book) {
    const { data, error } = await db.rpc("get_event_vote_tallies", { _event_slug: NEXT_BOOK_VOTE_SLUG });
    if (error) throw error;
    const top = [...(data ?? [])].sort((a: any, b: any) => b.vote_count - a.vote_count), tie = top.length > 1 && top[0].vote_count === top[1].vote_count;
    out.vote = { title: tie ? null : titleOf(top[0]?.option_key), votes: top[0]?.vote_count ?? 0, total: top[0]?.total_votes ?? 0, closes: detroitParts(NEXT_BOOK_VOTE_CLOSES_AT.toISOString()).date };
  }
  return out;
}

async function numbersFor(e: ClubEvent, names: boolean): Promise<EventNumbers> {
  const id = e.key.slice(e.key.indexOf(":") + 1);
  if (e.source === "private") {
    const { data, error } = await db.from("private_event_tasks").select("is_done").eq("event_id", id);
    if (error) throw error;
    return { portalTotal: data.length, portalOpen: data.filter((t: any) => !t.is_done).length };
  }
  const waitlist = await count(db.from("event_waitlist").select("id", { count: "exact", head: true }).eq("event_id", id).in("status", ["waiting", "notified"]));
  const requests = await count(db.from("event_guest_requests").select("id", { count: "exact", head: true }).eq("event_id", id).eq("status", "pending"));
  if (e.round) return { ...(await societyNumbers(id, e.round, names)), waitlist, requests };
  const { data, error } = await db.from("event_tickets").select(names ? "id,attendee_first_name,attendee_last_name,buyer_first_name,buyer_last_name" : "id").eq("event_id", id).in("status", ["paid", "checked_in"]);
  if (error) throw error;
  const name = (t: any) => [t.attendee_first_name ?? t.buyer_first_name, t.attendee_first_name ? t.attendee_last_name : t.buyer_last_name].filter(Boolean).join(" ") || "Name not given";
  return { waitlist, requests, sold: data.length, ...(names ? { people: { going: data.map(name).sort(), waiting: [], cannot: [] } } : {}) };
}

/**
 * Live figures (same status rules as useEventStats in the Events portal) for the events on screen. The owner also gets the names; the assistant gets counts only. The database gives them to club staff roles;
 * for any other login the first check is refused and nothing shows, never a misleading zero.
 */
export function useEventNumbers(f: Founder) {
  const events = f.data.events.filter((e) => e.source !== "own" && e.date >= f.today);
  return useQuery({
    queryKey: ["founder", "event-numbers", f.owner, f.today, events.map((e) => e.key).join()],
    enabled: events.length > 0, staleTime: 60_000, refetchOnWindowFocus: true, refetchOnMount: true, retry: 1,
    queryFn: async (): Promise<Record<string, EventNumbers>> => {
      const { error } = await db.rpc("staff_society_roster");
      if (error) { if (f.owner) throw error; return {}; }
      return Object.fromEntries(await Promise.all(events.map(async (e) => [e.key, await numbersFor(e, f.owner)] as const)));
    },
  });
}
