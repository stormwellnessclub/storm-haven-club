/** Add campaign identity only, never recipient identity or personal short-link codes. */
export function campaignSourceUrl(target: string, channel: 'email' | 'sms', campaignId: string): string {
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(campaignId)) return target;
  const url = new URL(target);
  if (!url.searchParams.has('utm_source') && !url.searchParams.has('utm_medium')) {
    url.searchParams.set('utm_source', 'storm');
    url.searchParams.set('utm_medium', channel);
    if (!url.searchParams.has('utm_campaign')) url.searchParams.set('utm_campaign', campaignId);
  }
  return url.toString();
}
