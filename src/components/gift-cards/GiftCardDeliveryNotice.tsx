import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { giftDeliveryState, giftDeliveryPollInterval, type GiftDeliveryResult } from '@/lib/giftCardDelivery';
export function GiftCardDeliveryNotice({ result, recipientEmail, scheduledSendAt, confirmation }: { result: GiftDeliveryResult; recipientEmail: string; scheduledSendAt?: string | null; confirmation?: { paymentIntentId: string; clientSecret: string; startedAt: number } | null }) {
  const delivery = useQuery({
    queryKey: ['gift-delivery-confirmation', confirmation?.paymentIntentId, confirmation?.startedAt],
    enabled: !!confirmation && giftDeliveryState(result) === 'pending',
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('confirm-gift-card-purchase', {
        body: { payment_intent_id: confirmation!.paymentIntentId, client_secret: confirmation!.clientSecret },
      });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || 'Could not check gift delivery');
      return data as GiftDeliveryResult;
    },
    refetchInterval: (query) => confirmation ? giftDeliveryPollInterval(query.state.data ?? result, confirmation.startedAt) : false,
    refetchOnWindowFocus: false,
  });
  const state = giftDeliveryState(delivery.data ?? result);
  return <span>{state === 'sent'
    ? `Gift email sent to ${recipientEmail}.`
    : state === 'scheduled'
    ? `Scheduled — we'll email it to ${recipientEmail} on ${scheduledSendAt ? format(new Date(scheduledSendAt), "PPP 'at' p") : 'the scheduled date'}.`
    : state === 'failed'
    ? `Your purchase is saved. The gift email to ${recipientEmail} didn't go through — our team will resend it.`
    : `Sending the gift email to ${recipientEmail} now.`}
    {' '}A receipt is on its way to your inbox, and this gift is saved in your account history.
  </span>;
}
