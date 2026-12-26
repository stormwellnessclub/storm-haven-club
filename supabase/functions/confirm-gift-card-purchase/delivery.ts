/** Missing delivery evidence means unknown, never a failed send. */
export function confirmationDelivery(card: { status: unknown; email_sent_at?: unknown; scheduled_send_at?: unknown }, auditStatus?: string | null, now = Date.now()) {
  const emailSent = !!card.email_sent_at || auditStatus === 'sent';
  const scheduled = !emailSent && (card.status === 'scheduled' || (card.status === 'pending' && !!card.scheduled_send_at && new Date(String(card.scheduled_send_at)).getTime() > now));
  const emailFailed = !emailSent && !scheduled && auditStatus === 'failed';
  return { emailSent, scheduled, emailFailed, processing: !emailSent && !scheduled && !emailFailed };
}
