import { expect, it } from 'vitest';
import { calendarDay, calendarMoveTime, calendarOffset } from './ptCalendarMove';
it('moves to 10 AM Detroit in winter, rounding to five minutes', () => {
 expect(calendarMoveTime('2027-01-02', 361)).toBe('2027-01-02T15:00:00.000Z');
 expect(calendarOffset('2027-01-02T15:00:00Z')).toBe(360);
});
it('keeps Detroit dates and daylight saving time independent of browser timezone', () => {
 expect(calendarMoveTime('2027-07-02', 360)).toBe('2027-07-02T14:00:00.000Z');
 expect(calendarDay('2027-01-03T02:00:00Z')).toBe('2027-01-02');
});