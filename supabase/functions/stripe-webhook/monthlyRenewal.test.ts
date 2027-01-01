import { describe, expect, it } from 'vitest';
import { enteredMonthlyRenewal } from './monthlyRenewal';

const monthly = {
  metadata: { membership_billing_transition: 'monthly_at_renewal', billing_type: 'monthly', is_founding_member: 'true' },
  items: { data: [20000, 629].map(() => ({ price: { recurring: { interval: 'month', interval_count: 1 } } })) },
};

describe('monthly dues at the end of a paid annual term', () => {
  it('recognizes the entered monthly phase without removing founding history', () => {
    expect(enteredMonthlyRenewal(monthly)).toBe(true);
    expect(monthly.metadata.is_founding_member).toBe('true');
  });
  it('does not change billing while the current paid annual phase is active', () => {
    expect(enteredMonthlyRenewal({ ...monthly, items: { data: [{ price: { recurring: { interval: 'year', interval_count: 1 } } }] } })).toBe(false);
  });
  it('does not apply to an untagged subscription or the separate initiation fee', () => {
    expect(enteredMonthlyRenewal({ ...monthly, metadata: { billing_type: 'monthly' } })).toBe(false);
    expect(enteredMonthlyRenewal({ ...monthly, metadata: { type: 'annual_fee' } })).toBe(false);
  });
  it('rejects empty and mixed-interval items', () => {
    expect(enteredMonthlyRenewal({ ...monthly, items: { data: [] } })).toBe(false);
    expect(enteredMonthlyRenewal({ ...monthly, items: { data: [...monthly.items.data, { price: { recurring: { interval: 'year', interval_count: 1 } } }] } })).toBe(false);
  });
});