import { describe, expect, it } from 'vitest';
import { publicSourcePath, sourceEvidence } from './spaBookingSource';
import { campaignSourceUrl } from '../../supabase/functions/_shared/campaignSourceUrl';

describe('spa source privacy', () => {
  it('keeps only allowed markers, host and public path; never contact details or query tokens', () => {
    const e = sourceEvidence('https://stormwellnessclub.com/spa?utm_source=google&utm_medium=cpc&utm_campaign=massage&gclid=abc12345&email=private@example.com&guestAccess=secret', 'https://google.com/search?q=private', true, true);
    expect(e).toMatchObject({ source: 'google', medium: 'cpc', campaign: 'massage', googleClick: true, referrer: 'google.com', landing: '/spa' });
    expect(JSON.stringify(e)).not.toMatch(/private|secret|abc12345|search\?/);
  });
  it('does not collect visit data when analytics is declined', () => {
    expect(sourceEvidence('https://stormwellnessclub.com/spa?gclid=abc12345', 'https://google.com', false, true)).toEqual({ analytics: false, advertising: false });
  });
  it('removes paid markers and ad identifiers when advertising is declined', () => {
    expect(sourceEvidence('https://stormwellnessclub.com/spa?utm_source=meta&utm_medium=paid_social&utm_campaign=massage&fbclid=abc12345', '', true, false)).toMatchObject({ source: '', medium: '', campaign: '', metaClick: false });
  });
  it('keeps a consent-permitted email marker when ads are declined', () => {
    expect(sourceEvidence('https://stormwellnessclub.com/spa?utm_source=storm&utm_medium=email', '', true, false)).toMatchObject({ source: 'storm', medium: 'email' });
  });
  it('does not record internal referrers or private paths', () => {
    expect(sourceEvidence('https://stormwellnessclub.com/spa', 'https://stormwellnessclub.com/', true, true)).toMatchObject({ referrer: '' });
    expect(publicSourcePath('/events/print-requests/private')).toBe('');
    expect(publicSourcePath('/portal/bookings')).toBe('');
  });
  it('rejects personal information embedded in campaign names', () => {
    expect(sourceEvidence('https://stormwellnessclub.com/spa?utm_campaign=person@example.com', '', true, true)).toMatchObject({ campaign: '' });
  });
});
describe('campaign source redirects', () => {
  const id = '11111111-1111-4111-8111-111111111111';
  it.each(['email', 'sms'] as const)('preserves destination and fragment with %s campaign marker only', channel => {
    const u = new URL(campaignSourceUrl('https://stormwellnessclub.com/spa?book=signature#menu', channel, id));
    expect(u.pathname).toBe('/spa'); expect(u.hash).toBe('#menu'); expect(u.searchParams.get('book')).toBe('signature');
    expect(u.searchParams.get('utm_medium')).toBe(channel); expect(u.searchParams.get('utm_campaign')).toBe(id);
  });
  it('does not replace existing campaign evidence', () => {
    const target = 'https://stormwellnessclub.com/spa?utm_source=google&utm_medium=cpc';
    expect(campaignSourceUrl(target, 'email', id)).toBe(target);
  });
});
