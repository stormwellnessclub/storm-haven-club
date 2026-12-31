import { fromZonedTime, formatInTimeZone } from 'date-fns-tz';

export const PT_TIMEZONE = 'America/Detroit';
export function calendarMoveTime(day: string, offsetPixels: number, pixelsPerMinute = 1.5) {
  const minutes = Math.max(360, Math.min(1255, 360 + Math.round(offsetPixels / pixelsPerMinute / 5) * 5));
  const time = `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  return fromZonedTime(`${day}T${time}:00`, PT_TIMEZONE).toISOString();
}
export const calendarDay = (iso: string) => formatInTimeZone(iso, PT_TIMEZONE, 'yyyy-MM-dd');
export const calendarOffset = (iso: string) => {
  const [h, m] = formatInTimeZone(iso, PT_TIMEZONE, 'HH:mm').split(':').map(Number);
  return (h * 60 + m - 360) * 1.5;
};