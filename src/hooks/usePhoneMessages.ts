import { useEffect } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { detroitInputToIso, phoneMessageSearchTerm, type PhoneMessage, type PhoneMessageForm, type PhoneMessageStatus, type PhoneMessageUpdate } from '@/lib/phoneMessages';

const PAGE = 50;
const db = supabase as any;
export interface PhoneMessageFilters { q: string; status: string; from: string; to: string }

/** Refreshes every phone-message list when a message is added or updated on any device. */
function usePhoneMessagesLive() {
  const client = useQueryClient();
  useEffect(() => {
    const channel = supabase
      .channel(`phone-messages-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'phone_messages' }, () => client.invalidateQueries({ queryKey: ['phone-messages'] }))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [client]);
}

export function usePhoneMessages(filters: PhoneMessageFilters) {
  usePhoneMessagesLive();
  return useInfiniteQuery({
    queryKey: ['phone-messages', 'list', filters],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      let q = db.from('phone_messages').select('*');
      const term = phoneMessageSearchTerm(filters.q);
      if (term) q = q.or(`caller_name.ilike.%${term}%,callback_number.ilike.%${term}%`);
      if (filters.status) q = q.eq('status', filters.status);
      if (filters.from) q = q.gte('call_at', detroitInputToIso(`${filters.from}T00:00`));
      if (filters.to) q = q.lt('call_at', new Date(Date.parse(detroitInputToIso(`${filters.to}T23:59`)) + 60_000).toISOString());
      const { data, error } = await q
        .order('is_pending', { ascending: false }).order('call_at', { ascending: false }).order('id', { ascending: false })
        .range(pageParam, pageParam + PAGE - 1);
      if (error) throw new Error(error.message);
      return (data || []) as PhoneMessage[];
    },
    getNextPageParam: (last, all) => (last.length === PAGE ? all.reduce((n, p) => n + p.length, 0) : undefined),
  });
}

export function usePhoneMessagePendingCount(live = true) {
  return useQuery({
    queryKey: ['phone-messages', 'pending-count'],
    queryFn: async () => {
      const { count, error } = await db.from('phone_messages').select('id', { count: 'exact', head: true }).eq('status', 'follow_up_pending');
      if (error) throw new Error(error.message);
      return count || 0;
    },
    refetchInterval: live ? 60_000 : false,
  });
}

export function usePhoneMessageHistory(messageId: string | null) {
  return useQuery({
    queryKey: ['phone-messages', 'history', messageId],
    enabled: !!messageId,
    queryFn: async () => {
      const { data, error } = await db.from('phone_message_updates').select('*').eq('message_id', messageId).order('recorded_at', { ascending: true }).order('id', { ascending: true });
      if (error) throw new Error(error.message);
      return (data || []) as PhoneMessageUpdate[];
    },
  });
}

export function useRecordPhoneMessage() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (form: PhoneMessageForm) => {
      const { error } = await db.rpc('phone_message_record', {
        p_staff_name: form.staffName, p_caller_name: form.callerName, p_callback_number: form.callbackNumber, p_email: form.email,
        p_requested: form.requested, p_reason: form.reason, p_urgency: form.urgency, p_routed_to: form.routedTo,
        p_action_taken: form.actionTaken, p_status: form.status, p_call_at: form.callAt ? detroitInputToIso(form.callAt) : null,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => { client.invalidateQueries({ queryKey: ['phone-messages'] }); toast.success('Phone message saved'); },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useUpdatePhoneMessage() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (u: { id: string; staffName: string; status: PhoneMessageStatus; routedTo: string; actionTaken: string }) => {
      const { error } = await db.rpc('phone_message_update', { p_message: u.id, p_staff_name: u.staffName, p_status: u.status, p_routed_to: u.routedTo, p_action_taken: u.actionTaken });
      if (error) throw new Error(error.message);
    },
    onSuccess: () => { client.invalidateQueries({ queryKey: ['phone-messages'] }); toast.success('Update saved'); },
    onError: (e: Error) => toast.error(e.message),
  });
}

/** One-hour link to the staff-only phone etiquette document. */
export function usePhoneEtiquetteLink() {
  return useQuery({
    queryKey: ['phone-etiquette-link'],
    staleTime: 30 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from('staff-reference').createSignedUrl('phone-etiquette.pdf', 3600);
      if (error) throw new Error(error.message);
      return data.signedUrl;
    },
  });
}
