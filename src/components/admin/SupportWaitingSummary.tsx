import { useAdminSupportNotifications } from '@/hooks/useAdminSupportNotifications';
import { useAdminCafeNotifications } from '@/hooks/useAdminCafeNotifications';
export function SupportWaitingSummary() {
  const { data: support } = useAdminSupportNotifications();
  const { data: cafe } = useAdminCafeNotifications();
  const waiting = support?.unacknowledgedCount ?? 0;
  const orders = cafe?.totalActiveCount ?? 0;
  if (!waiting && !orders) return null;
  return <div className="border-b border-border bg-muted px-4 py-2 text-sm" role="status">
    {waiting > 0 && <p>Support reminders: <strong>{waiting}</strong> {waiting === 1 ? 'message' : 'messages'} waiting to be received</p>}
    {orders > 0 && <p>Café reminders: <strong>{orders}</strong> {orders === 1 ? 'order' : 'orders'} waiting to be fulfilled</p>}
  </div>;
}
