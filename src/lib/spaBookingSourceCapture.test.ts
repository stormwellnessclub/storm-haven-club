import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ rpc: vi.fn(), canTrack: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: mocks.rpc } }));
vi.mock('@/lib/consent', () => ({ canTrack: mocks.canTrack }));
beforeEach(() => { vi.resetModules(); mocks.rpc.mockReset().mockResolvedValue({data:true,error:null}); mocks.canTrack.mockReset().mockResolvedValue(true); });
describe('visit source capture lifecycle', () => {
  it('keeps first entry through internal navigation and records later explicitly tagged entry', async () => {
    const c = await import('./spaBookingSourceCapture');
    c.observeSpaBookingSource('https://stormwellnessclub.com/?utm_source=google&utm_medium=cpc', 'https://google.com/');
    c.observeSpaBookingSource('https://stormwellnessclub.com/spa', 'https://stormwellnessclub.com/');
    await c.bookingSourceCaptureId();
    expect(mocks.rpc.mock.calls[0][1].p_source.landing).toBe('/');
    c.observeSpaBookingSource('https://stormwellnessclub.com/spa?utm_source=storm&utm_medium=email', '');
    await c.bookingSourceCaptureId();
    expect(mocks.rpc.mock.calls.at(-1)?.[1].p_source.medium).toBe('email');
    expect(new Set(mocks.rpc.mock.calls.map(v => v[1].p_id)).size).toBe(1);
  });
  it('rechecks refusal before saving and clears pending evidence', async () => {
    const c = await import('./spaBookingSourceCapture');
    c.observeSpaBookingSource('https://stormwellnessclub.com/spa?gclid=abc12345', 'https://google.com');
    await c.bookingSourceCaptureId();
    mocks.canTrack.mockResolvedValue(false);
    await c.bookingSourceCaptureId();
    expect(mocks.rpc.mock.calls.at(-1)?.[1].p_source).toEqual({ analytics:false, advertising:false });
  });
  it('does not associate a source when capture fails', async () => {
    mocks.rpc.mockResolvedValue({data:false,error:null});
    const c = await import('./spaBookingSourceCapture');
    c.observeSpaBookingSource('https://stormwellnessclub.com/spa', '');
    expect(await c.bookingSourceCaptureId()).toBeNull();
  });
});
