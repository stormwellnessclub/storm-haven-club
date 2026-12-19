/** Only allow public page paths, never private links or arbitrary query parameters. */
export function publicSourcePath(path: string): string {
  if (!/^\/[a-zA-Z0-9_/-]*$/.test(path) || path.length > 160 || /^\/(admin|frontdesk|kiosk|member|portal|go|unsubscribe|auth|events\/print-requests|eventsportal)/.test(path)) return '';
  return path;
}
export function sourceEvidence(href: string, referrer: string, analytics: boolean, advertising: boolean) {
  if (!analytics) return { analytics: false, advertising: false };
  const url = new URL(href);
  const clean = (key: string, max: number) => {
    const value = url.searchParams.get(key) || '';
    return value.length <= max && /^[a-zA-Z0-9_. -]*$/.test(value) ? value : '';
  };
  let host = '';
  try { const r = new URL(referrer); if (r.hostname !== url.hostname && !/(^|\.)stormwellnessclub\.com$/.test(r.hostname) && !/(^|\.)lovable\.app$/.test(r.hostname)) host = r.hostname; } catch { /* no referrer */ }
  const medium = clean('utm_medium', 40).toLowerCase();
  const paid = ['cpc', 'ppc', 'paid', 'paid_social', 'paid-social', 'display'].includes(medium);
  return { analytics, advertising, landing: publicSourcePath(url.pathname), referrer: host,
    source: !advertising && paid ? '' : clean('utm_source', 60).toLowerCase(),
    medium: !advertising && paid ? '' : medium,
    campaign: !advertising && paid ? '' : clean('utm_campaign', 100),
    googleClick: advertising && ['gclid', 'gbraid', 'wbraid'].some(k => /^[a-zA-Z0-9_-]{6,200}$/.test(url.searchParams.get(k) || '')),
    metaClick: advertising && /^[a-zA-Z0-9_-]{6,200}$/.test(url.searchParams.get('fbclid') || ''),
  };
}
export function sourceIsTagged(href: string) {
  const p = new URL(href).searchParams;
  return ['utm_source', 'utm_medium', 'gclid', 'gbraid', 'wbraid', 'fbclid'].some(k => p.has(k));
}
