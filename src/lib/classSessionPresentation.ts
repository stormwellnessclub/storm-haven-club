const FINAL_SPIN_SESSION_ID = "6d1d0335-3f61-4ac3-8138-d1b7752bf582";
const SCULPT_FINALE_SESSION_ID = "ab437f88-083b-487d-a7cf-bf83360f731d";

/** Presentation only: retain the original class identity, price and booking rules. */
export function classSessionPresentation(session: { id: string; session_date: string }) {
  if (session.id === SCULPT_FINALE_SESSION_ID && session.session_date === "2026-12-31") {
    return {
      name: "Sculpt: The 2026 Finale",
      description: "Seal the year with purpose in an elevated, candlelit studio atmosphere designed for deep focus and presence. Built around precise alignment, controlled time under tension, and intentional resistance, this challenging full-body class targets deep muscular engagement and core stability without rushing a single rep. Expect deliberate, form-first strength blocks set to a curated year-end soundscape that demands focus and honors quality movement. Stay after class to toast to 2027 with complimentary wellness shots—leaving you feeling strong, restored, and grounded for the year ahead.",
      categoryLabel: "Mat Sculpt",
      category: "aerobics",
      theme: "sculpt",
    };
  }
  if (session.id !== FINAL_SPIN_SESSION_ID || session.session_date !== "2026-12-31") return null;
  return {
    name: "The Final Spin-Down",
    description: "Close out 2026 in the saddle with our ultimate New Year’s Eve indoor cycle session. Packed with the biggest tracks of the year, steep resistance climbs, and high-speed sprints, this high-output ride is built to leave everything on the bike before 2027 begins. Clip in, ride with the pack, and earn your night out. Stick around afterward for complimentary wellness shots as we send off 2026 feeling energized, clear-headed, and centered for the new year.",
    categoryLabel: "Cycling",
    category: "cycling",
    theme: "spin",
  };
}