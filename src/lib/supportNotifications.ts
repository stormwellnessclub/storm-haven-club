import type { QueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export function receivedFeedback(remaining: number, acknowledged = true): string {
  if (!acknowledged) return 'Reminder re-enabled for this request';
  return remaining > 0
    ? `Received — ${remaining} other ${remaining === 1 ? 'message is' : 'messages are'} still waiting`
    : 'Received — reminder silenced';
}

export function waitingFirst<T extends { acknowledged_at?: string | null; status?: string }>(rows: T[]): T[] {
  const waiting = (row: T) => !row.acknowledged_at && ['open','in_progress'].includes(row.status || 'open');
  return [...rows].sort((a,b) => Number(waiting(b)) - Number(waiting(a)));
}

export const SUPPORT_QUERY_KEYS = ['admin-support-notifications', 'checkin-support-conversations', 'kiosk-support-conversations', 'admin-email-conversations', 'admin-email-messages'];
export function refreshSupportViews(client: QueryClient) {
  return Promise.all(SUPPORT_QUERY_KEYS.map(key => client.invalidateQueries({ queryKey: [key] })));
}

export async function refreshReceivedFeedback(client: QueryClient, acknowledged = true) {
  await refreshSupportViews(client);
  const { data, error } = await supabase.rpc('kiosk_support_notification_counts');
  if (error) return acknowledged ? 'Received — unable to check other waiting messages' : receivedFeedback(0, false);
  const row = Array.isArray(data) ? data[0] : data;
  return receivedFeedback(row?.unacknowledged_count ?? 0, acknowledged);
}

export async function supportReplyTimes(ids: string[]) {
  const result = new Map<string, string>();
  // Batch lookups; staff-only function exposes no sender, provider or failure data.
  for (let i=0; i<ids.length; i+=1000) {
    const { data, error } = await supabase.rpc('staff_support_reply_times', { p_conversation_ids: ids.slice(i, i+1000) });
    if (error) throw error;
    for (const row of data || []) result.set(row.conversation_id, row.sent_at);
  }
  return result;
}
