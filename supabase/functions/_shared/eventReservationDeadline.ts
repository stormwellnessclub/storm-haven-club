/** A null deadline preserves events without a reservation cutoff. */
export function eventReservationsClosed(deadline: string | null | undefined, now = Date.now()): boolean {
  return !!deadline && now >= Date.parse(deadline);
}
