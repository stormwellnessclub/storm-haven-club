/** Recovery sessions that need no advance notice; other treatments retain two hours. */
export function spaBookingNoticeMinutes(service: { name: string }): number {
  return /red[\s-]*light|dry[\s-]*cryo|zero[\s-]*body.*cryo/i.test(service.name) ? 0 : 120;
}