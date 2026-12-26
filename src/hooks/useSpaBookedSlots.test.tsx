import { createElement, type PropsWithChildren } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { generateAvailableStartTimes } from '@/lib/spaAvailability';
import { useSpaBookedSlots } from './useSpaBooking';

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null }) }));

const date = new Date(2026, 11, 25);
const window = { id:'w',service_id:'s',therapist_id:'t',room_id:'r',day_of_week:5,start_time:'10:00',end_time:'19:00',max_bookings:1,is_active:true };
const unassigned = { appointment_time:'13:00',duration_minutes:60,cleanup_minutes:15,staff_id:null,room_id:null };
const closure = { closure_date:'2026-12-25',appointment_time:'00:00',duration_minutes:1440,cleanup_minutes:0,staff_id:null,room_id:null };
const clients: QueryClient[] = [];
function wrapper({ children }: PropsWithChildren) {
  const client = new QueryClient({ defaultOptions: { queries: { retry:false } } });
  clients.push(client);
  return createElement(QueryClientProvider, { client }, children);
}
afterEach(() => { clients.forEach(c => c.clear()); clients.length = 0; rpc.mockReset(); });

it('keeps unassigned busy rows distinct from the explicitly sourced closure', async () => {
  rpc.mockImplementation(async (name: string) => ({ data: name === 'get_spa_busy_slots' ? [unassigned, { ...closure, closure_date:undefined }] : [closure], error:null }));
  const { result } = renderHook(() => useSpaBookedSlots(date), { wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(result.current.data?.filter(b => b.closure_date)).toEqual([closure]);
  expect(rpc).toHaveBeenCalledWith('get_spa_closure_slots', { p_from:'2026-12-25',p_to:'2026-12-25' });
  expect(generateAvailableStartTimes([window],'s',date,60,15,result.current.data)).toEqual([]);
});
it('offers free times when the only busy row is an unassigned appointment', async () => {
  rpc.mockImplementation(async (name: string) => ({ data:name === 'get_spa_busy_slots' ? [unassigned] : [],error:null }));
  const { result } = renderHook(() => useSpaBookedSlots(date), { wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(generateAvailableStartTimes([window],'s',date,60,15,result.current.data)).toContain('13:00');
});
it('does not silently discard a failed closure lookup', async () => {
  rpc.mockImplementation(async (name: string) => ({ data:name === 'get_spa_busy_slots' ? [unassigned] : null,error:name === 'get_spa_closure_slots' ? { message:'Closure lookup failed' } : null }));
  const { result } = renderHook(() => useSpaBookedSlots(date), { wrapper });
  await waitFor(() => expect(result.current.isError).toBe(true));
  expect(result.current.data).toBeUndefined();
});