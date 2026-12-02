import { Link } from "react-router-dom";
import { SOCIETY_ROUNDS } from "@/lib/societyBooks";
import type { AttendanceRow, AttendanceStatus } from "@/lib/societyRoundAttendance";

export const ATTENDANCE_LABEL: Record<AttendanceStatus, string> = {
  yes: "Going", maybe: "Maybe", no: "Can't make it", dismissed: "Haven't answered", none: "Haven't answered",
};
const roundShort = (k: string) => SOCIETY_ROUNDS.find((r) => r.key === k)?.label.split(":")[0] ?? k;

/** Plain reason a person appears on the list. */
export function sourceLabel(r: AttendanceRow): string {
  if (!r.rounds.length) return r.viaEvent ? "Reserved a spot on the event page (not in a round)" : "RSVP only";
  const parts = [`${roundShort(r.rounds[0])} member`];
  if (r.rounds.length > 1) parts.push(`also in ${r.rounds.slice(1).map(roundShort).join(", ")}`);
  if (r.viaEvent) parts.push("reserved on the event page");
  return parts.join(" · ");
}

const SECTIONS: { key: string; title: string; match: (s: AttendanceStatus) => boolean }[] = [
  { key: "yes", title: "Going", match: (s) => s === "yes" },
  { key: "maybe", title: "Maybe", match: (s) => s === "maybe" },
  { key: "no", title: "Can't make it", match: (s) => s === "no" },
  { key: "none", title: "Haven't answered", match: (s) => s === "none" || s === "dismissed" },
];

/** The shared Higher Self Society list (useSocietyRoundAttendance): same names and counts on every page. */
export function SocietyRsvpList({ rows, showContact = true, showLink = true }: { rows: AttendanceRow[]; showContact?: boolean; showLink?: boolean }) {
  const groups = SECTIONS.map((sec) => ({ ...sec, rows: rows.filter((r) => sec.match(r.status)) }));
  const anchor = (k: string) => `society-rsvp-${k}`;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="flex flex-wrap gap-x-3">
          {groups.map((g) => (
            <button key={g.key} type="button" className="hover:underline" onClick={() => document.getElementById(anchor(g.key))?.scrollIntoView({ behavior: "smooth", block: "nearest" })}>
              <strong>{g.rows.length}</strong> {g.title.toLowerCase()}
            </button>
          ))}
        </span>
        {showLink && <Link to="/events-portal/society" className="text-xs underline text-muted-foreground">Open Higher Self Society</Link>}
      </div>
      <div className="border rounded text-sm max-h-[32rem] overflow-auto">
        {groups.map((g) => (
          <div key={g.key} id={anchor(g.key)}>
            <div className="sticky top-0 bg-muted px-3 py-1.5 text-xs font-semibold uppercase tracking-wide">{g.title} ({g.rows.length})</div>
            {g.rows.length === 0 ? (
              <div className="px-3 py-2 text-xs text-muted-foreground">Nobody</div>
            ) : (
              <div className="divide-y">
                {g.rows.map((r) => (
                  <div key={r.key} className="px-3 py-2 min-w-0">
                    <div className="font-medium truncate">{r.name}</div>
                    <div className="text-xs text-muted-foreground truncate">{sourceLabel(r)}</div>
                    {showContact && (r.email || r.phone) && <div className="text-xs text-muted-foreground truncate">{[r.email, r.phone].filter(Boolean).join(" · ")}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
