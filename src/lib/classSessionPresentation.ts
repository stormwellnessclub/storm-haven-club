const FINAL_SPIN_SESSION_ID = "6d1d0335-3f61-4ac3-8138-d1b7752bf582";

/** Presentation only: retain the original class identity, price and booking rules. */
export function classSessionPresentation(session: { id: string; session_date: string }) {
  if (session.id !== FINAL_SPIN_SESSION_ID || session.session_date !== "2026-12-31") return null;
  return {
    name: "The Final Spin-Down",
    description: "Close out 2026 in the saddle with our ultimate New Year’s Eve indoor cycle session. Packed with the biggest tracks of the year, steep resistance climbs, and high-speed sprints, this high-output ride is built to leave everything on the bike before 2027 begins. Clip in, ride with the pack, and earn your night out.",
    categoryLabel: "Cycling",
  };
}