import { describe, it, expect } from 'vitest';
import { giftDeliveryState, giftDeliveryPollInterval } from './giftCardDelivery';
import { confirmationDelivery } from '../../supabase/functions/confirm-gift-card-purchase/delivery';

describe('gift email confirmation must reflect evidence, not missing flags', () => {
  it('an already activated gift with a sent timestamp is sent', () => {
    expect(giftDeliveryState(confirmationDelivery({ status: 'active', email_sent_at: '2026-12-25T23:04:04Z' }))).toBe('sent');
  });
  it('a buyer arriving before activation sees pending, not failure', () => {
    expect(giftDeliveryState(confirmationDelivery({ status: 'pending' }))).toBe('pending');
  });
  it('activation before the email finishes is still pending', () => {
    expect(giftDeliveryState(confirmationDelivery({ status: 'active' }))).toBe('pending');
  });
  it('a successful recorded send remains sent even if timestamp saving lags', () => {
    expect(giftDeliveryState(confirmationDelivery({ status: 'active' }, 'sent'))).toBe('sent');
  });
  it('only a recorded failed send is a failure', () => {
    expect(giftDeliveryState(confirmationDelivery({ status: 'active' }, 'failed'))).toBe('failed');
  });
  it('later failure evidence never overrides a saved sent gift', () => {
    expect(giftDeliveryState(confirmationDelivery({ status: 'active', email_sent_at: 'saved' }, 'failed'))).toBe('sent');
  });
  it('a queued gift stays scheduled, even when its due time has just passed', () => {
    expect(giftDeliveryState(confirmationDelivery({ status: 'scheduled', scheduled_send_at: '2026-12-25T14:00:00Z' }))).toBe('scheduled');
  });
  it('a pending future gift is scheduled', () => {
    expect(giftDeliveryState(confirmationDelivery({ status: 'pending', scheduled_send_at: '2026-12-26T14:00:00Z' }, null, Date.parse('2026-12-25T14:00:00Z')))).toBe('scheduled');
  });
  it('unknown old responses must not appear failed', () => {
    expect(giftDeliveryState({})).toBe('pending');
  });
  it('checks pending delivery every two seconds for at most thirty seconds', () => {
    expect(giftDeliveryPollInterval({}, 1000, 30_999)).toBe(2000);
    expect(giftDeliveryPollInterval({}, 1000, 31_000)).toBe(false);
  });
  it.each([{ emailSent: true }, { scheduled: true }, { emailFailed: true }])('stops checks on a known outcome: %j', (result) => {
    expect(giftDeliveryPollInterval(result, 1000, 2000)).toBe(false);
  });
});
