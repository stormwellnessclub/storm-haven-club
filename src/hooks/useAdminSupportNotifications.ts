import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

interface SupportNotifications {
  openCount: number;
  unreadCount: number;
  totalActiveCount: number;
  /** Open/in-progress requests that no staff member has marked "received" yet. */
  unacknowledgedCount: number;
  /** Timestamp of the newest member message — used to detect arrivals that don't move the counts. */
  latestMemberMessageAt: string | null;
}


export function useAdminSupportNotifications() {
  return useQuery({
    queryKey: ['admin-support-notifications'],
    queryFn: async (): Promise<SupportNotifications> => {
      try {
        // One authoritative aggregate for all staff stations; no capped row counts.
        const { data, error } = await supabase.rpc('kiosk_support_notification_counts');
        if (error) throw error;
        const row = Array.isArray(data) ? data[0] : data;
        const openCount = row?.open_count ?? 0;
        const unreadCount = row?.unread_count ?? 0;
        return {
          openCount, unreadCount, totalActiveCount: openCount + unreadCount,
          unacknowledgedCount: row?.unacknowledged_count ?? 0,
          latestMemberMessageAt: row?.latest_member_message_at ?? null,
        };
      } catch (error) {
        console.error('Failed to load admin support notifications:', error);
        return {
          openCount: 0,
          unreadCount: 0,
          totalActiveCount: 0,
          unacknowledgedCount: 0,
          latestMemberMessageAt: null,
        };
      }
    },
    // Realtime is the primary path; this poll is only the safety net, so it
    // runs once a minute. Background windows keep polling — a front desk or
    // admin tab is almost never the focused window when a request lands.
    refetchInterval: 60000,
    refetchIntervalInBackground: true,

    // Keep polling through brief network/offline blips instead of pausing.
    networkMode: "always" as const,
    // Check immediately when the window comes back to the front.
    refetchOnWindowFocus: true,
    staleTime: 5000,
  });
}


export function useMarkMessagesAsRead() {
  return async (conversationId: string) => {
    // Guarded RPC: works for every staff role (including front_desk), which
    // only has SELECT on email_messages.
    const { error } = await (supabase.rpc as any)('kiosk_mark_conversation_read', {
      p_conversation_id: conversationId,
    });

    if (error) {
      console.error('Failed to mark messages as read:', error);
    }
  };
}
