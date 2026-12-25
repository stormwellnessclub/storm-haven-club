import { Link } from 'react-router-dom';
import { ArrowRight, Phone } from 'lucide-react';
import { usePhoneMessagePendingCount } from '@/hooks/usePhoneMessages';

/** Shown only while phone messages are waiting on a follow-up. */
export function PhoneMessagesSummary({ to }: { to: string }) {
  const { data } = usePhoneMessagePendingCount();
  if (!data) return null;
  return (
    <Link to={to} className="flex items-center gap-2 rounded-lg border border-ops-warning bg-ops-paper p-4 text-ops-ink font-semibold">
      <Phone className="h-5 w-5" />
      {data} phone {data === 1 ? 'message needs' : 'messages need'} follow-up
      <ArrowRight className="ml-auto h-4 w-4" />
    </Link>
  );
}
