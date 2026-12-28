export const AFTER_HOURS_REPLY = 'Thank you for contacting Storm Wellness Club. You’ve reached us after hours. Your message will be addressed when we reopen.\n\nFor any billing or membership questions or inquiries, please email admin@stormwellnessclub.com.';
export type SpecialHoursDay = { date: string; label: string; name: string; hours: string; opens: number | null; closes: number | null };
export const SPECIAL_HOURS: SpecialHoursDay[] = [
  { date: '2026-12-24', label: 'Dec 24', name: 'Christmas Eve', hours: '9:00 AM – 1:00 PM', opens: 540, closes: 780 },
  { date: '2026-12-25', label: 'Dec 25', name: 'Christmas', hours: 'Closed', opens: null, closes: null },
  { date: '2026-12-31', label: 'Dec 31', name: "New Year's Eve", hours: '8:00 AM – 4:00 PM', opens: 480, closes: 960 },
  { date: '2027-01-01', label: 'Jan 1', name: "New Year's Day", hours: '9:00 AM – 7:00 PM', opens: 540, closes: 1140 },
];
export function dayHours(date: string) {
  const special = SPECIAL_HOURS.find(d => d.date === date);
  if (special) return { opens: special.opens, closes: special.closes };
  const day = new Date(date + 'T12:00:00Z').getUTCDay();
  return day === 0 || day === 6 ? { opens: 480, closes: 1140 } : { opens: 390, closes: day === 5 ? 1200 : 1380 };
}
function previousDate(date: string) {
  const d = new Date(date + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10);
}
/** The closing that began this closed period; null means the club was open. */
export function closedPeriod(at: string | Date): string | null {
  const date = new Date(at);
  if (!Number.isFinite(date.getTime())) throw new Error('Invalid message timestamp');
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Detroit', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date);
  const p = Object.fromEntries(parts.map(p => [p.type, p.value]));
  let day = `${p.year}-${p.month}-${p.day}`;
  const minute = Number(p.hour) * 60 + Number(p.minute);
  const hours = dayHours(day);
  if (hours.opens !== null && minute >= hours.opens && minute < hours.closes!) return null;
  if (hours.closes !== null && minute >= hours.closes) return `${day}:${hours.closes}`;
  for (let i = 0; i < 14; i++) {
    day = previousDate(day);
    const prior = dayHours(day);
    if (prior.closes !== null) return `${day}:${prior.closes}`;
  }
  throw new Error('No preceding closing found');
}
export function acknowledgementEligible(senderType: string, category: string | null, timestamp: string) {
  return senderType === 'member' && (category === null || category === 'support') && closedPeriod(timestamp) !== null;
}
