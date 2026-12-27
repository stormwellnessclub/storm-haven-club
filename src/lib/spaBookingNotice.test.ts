import { describe, expect, it } from 'vitest';
import { spaBookingNoticeMinutes } from '../../supabase/functions/_shared/spaBookingNotice';
import { guestBookingDateError } from '../../supabase/functions/spa-guest-checkout/bookingDate';

const now = new Date('2026-12-27T20:57:30Z'); // 3:57:30 PM Michigan
describe('same-day recovery bookings', () => {
  for (const name of ['Red Light Therapy', 'Dry Cryotherapy', 'ZeroBody Cryo']) {
    it(`${name} has no two-hour wait and accepts a time minutes from now`, () => {
      const service = { name, category: 'Recovery' };
      expect(spaBookingNoticeMinutes(service)).toBe(0);
      expect(guestBookingDateError(service, '2026-12-27', '16:00', now)).toBeNull();
      expect(guestBookingDateError(service, '2026-12-27', '15:57', now)).toBe('Choose a time that has not already passed.');
    });
  }
  it('keeps two-hour notice for other treatments, including other recovery services', () => {
    for (const name of ['Massage', 'Seaweed Body Wrap', 'Ozone Sauna', 'Cold Plunge']) {
      const service = {name, category:'Recovery'};
      expect(spaBookingNoticeMinutes(service)).toBe(120);
      expect(guestBookingDateError(service, '2026-12-27', '16:00', now)).toBe('Choose a time at least 2 hours from now.');
      expect(guestBookingDateError(service, '2026-12-27', '18:00', now)).toBeNull();
    }
  });
});