import { formatInTimeZone } from 'date-fns-tz';
export function SupportReplyNote({ sentAt }: { sentAt?: string | null }) {
  if (!sentAt) return null;
  return <span className="block text-xs text-muted-foreground mt-1">Automatic after-hours reply sent · {formatInTimeZone(sentAt, 'America/Detroit', 'MMM d, h:mm a')}</span>;
}
