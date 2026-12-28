import { expect, it, vi } from 'vitest';
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: vi.fn() } }));
import { receivedFeedback, waitingFirst } from './supportNotifications';
it('tells staff another request is still ringing', () => {
 expect(receivedFeedback(1)).toBe('Received — 1 other message is still waiting');
 expect(receivedFeedback(2)).toBe('Received — 2 other messages are still waiting');
});
it('reports silence only when no waiting request remains', () => {
 expect(receivedFeedback(0)).toBe('Received — reminder silenced');
 expect(receivedFeedback(0,false)).toBe('Reminder re-enabled for this request');
});
it('puts waiting requests first without hiding received or resolved records', () => {
 const rows = [{id:'received',acknowledged_at:'date',status:'open'},{id:'resolved',status:'resolved'},{id:'waiting',status:'open'},{id:'waiting2',status:'in_progress'}];
 expect(waitingFirst(rows).map(r=>r.id)).toEqual(['waiting','waiting2','received','resolved']);
 expect(rows[0].id).toBe('received');
});
