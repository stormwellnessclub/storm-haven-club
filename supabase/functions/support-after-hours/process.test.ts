import { it, expect, vi } from 'vitest';
import { processAcknowledgement } from './process';
it('does not send twice when a closed period is already claimed', async () => {
  const send = vi.fn(), finish = vi.fn();
  await processAcknowledgement({ reserve: async () => ({ skip: 'already_sent' }), send, finish });
  expect(send).not.toHaveBeenCalled(); expect(finish).not.toHaveBeenCalled();
});
it('marks completion only after the email is accepted', async () => {
  const order: string[] = [];
  const result = await processAcknowledgement({ reserve: async () => ({ id: 'claim' }), send: async () => { order.push('send'); return { data: { success: true, data: { id: 'provider' } } }; }, finish: async (_, id) => { expect(id).toBe('provider'); order.push('finish'); return true; } });
  expect(order).toEqual(['send','finish']); expect(result.resolved).toBe(true);
});
it.each([{ error: { message: 'refused' } }, { data: { success: false } }, { data: { success: true, skipped: 'suppressed' } }, { data: { success: true } }])('does not mark failed or unconfirmed sends complete: %j', async result => {
  const finish = vi.fn(async () => false);
  await expect(processAcknowledgement({ reserve: async () => ({ id: 'claim' }), send: async () => result, finish })).rejects.toThrow();
  expect(finish).toHaveBeenCalledTimes(1); expect(finish).toHaveBeenCalledWith('claim', null, expect.any(String));
});
it('leaves general conversations unresolved after successful acceptance', async () => {
  const result = await processAcknowledgement({ reserve: async () => ({ id: 'claim' }), send: async () => ({ data: { success: true, data: { id: 'provider' } } }), finish: async () => false });
  expect(result.emailAccepted).toBe(true); expect(result.resolved).toBe(false);
});
