import { supabase } from '@/integrations/supabase/client';
import { canTrack } from '@/lib/consent';
import { publicSourcePath, sourceEvidence, sourceIsTagged } from './spaBookingSource';

// Visit evidence stays in memory; only an opaque capability travels with a saved checkout.
let captureId: string | null = null;
let first: { href: string; referrer: string } | null = null;
let latest: { href: string; referrer: string } | null = null;
let pending: Promise<void> = Promise.resolve();
let capturedAt = 0;
let saved = false;
async function persist(entry = latest || first) {
  if (!entry) return;
  const [analytics, advertising] = await Promise.all([canTrack('analytics'), canTrack('advertising')]);
  if (!captureId || Date.now() - capturedAt >= 24 * 3600000) { captureId = crypto.randomUUID(); capturedAt = Date.now(); }
  const { data, error } = await (supabase.rpc as any)('capture_spa_booking_source', {
    p_id: captureId, p_source: sourceEvidence(entry.href, entry.referrer, analytics, advertising),
  });
  saved = !error && data === true;
}
export function observeSpaBookingSource(href: string, referrer: string) {
  if (!publicSourcePath(new URL(href).pathname)) return;
  if (!first) first = { href, referrer };
  else if (sourceIsTagged(href)) latest = { href, referrer: '' };
  else return;
  const entry = latest || first;
  pending = pending.then(() => persist(entry)).catch(() => { saved = false; });
}
export function refreshSpaBookingSourceConsent() {
  pending = pending.then(() => persist()).catch(() => { saved = false; });
}
export async function bookingSourceCaptureId(): Promise<string | null> {
  await pending;
  // Recheck consent just before association, including consent changes during payment selection.
  try { await persist(); } catch { return null; }
  return saved ? captureId : null;
}
