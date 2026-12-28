import { describe, it, expect } from 'vitest';
import { closedPeriod, acknowledgementEligible } from '../_shared/supportHours';
describe('support closing times in Detroit', () => {
  it.each([
    ['2026-12-28T11:29:00Z', '2026-12-27:1140'], ['2026-12-28T11:30:00Z', null],
    ['2026-12-29T03:59:00Z', null], ['2026-12-29T04:00:00Z', '2026-12-28:1380'],
    ['2026-12-19T00:59:00Z', null], ['2026-12-19T01:00:00Z', '2026-12-18:1200'],
    ['2026-12-27T12:59:00Z', '2026-12-26:1140'], ['2026-12-27T13:00:00Z', null],
    ['2026-12-28T00:00:00Z', '2026-12-27:1140'],
  ])('evaluates %s', (date, expected) => expect(closedPeriod(date)).toBe(expected));
  it.each([
    ['2026-12-24T13:59:00Z', '2026-12-23:1380'], ['2026-12-24T14:00:00Z', null],
    ['2026-12-24T18:00:00Z', '2026-12-24:780'], ['2026-12-25T17:00:00Z', '2026-12-24:780'],
    ['2026-12-31T13:00:00Z', null], ['2026-12-31T21:00:00Z', '2026-12-31:960'],
    ['2027-01-01T13:59:00Z', '2026-12-31:960'], ['2027-01-01T14:00:00Z', null],
    ['2027-01-02T00:00:00Z', '2027-01-01:1140'],
  ])('honors the holiday at %s', (date, expected) => expect(closedPeriod(date)).toBe(expected));
  it('does not create loops from staff or other departments', () => {
    expect(acknowledgementEligible('staff', 'support', '2026-12-28T02:00:00Z')).toBe(false);
    expect(acknowledgementEligible('member', 'class_support', '2026-12-28T02:00:00Z')).toBe(false);
    expect(acknowledgementEligible('member', 'support', '2026-12-28T02:00:00Z')).toBe(true);
  });
  it('keeps repeated messages in the same closed period including Christmas', () => {
    expect(closedPeriod('2026-12-25T09:00:00Z')).toBe(closedPeriod('2026-12-26T12:00:00Z'));
  });
  it('starts a new key after a subsequent open day', () => {
    expect(closedPeriod('2026-12-28T02:00:00Z')).not.toBe(closedPeriod('2026-12-29T04:01:00Z'));
  });
});
