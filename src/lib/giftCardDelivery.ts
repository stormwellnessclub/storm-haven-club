export type GiftDeliveryResult = { emailSent?: boolean; emailFailed?: boolean; scheduled?: boolean };
export function giftDeliveryState(result: GiftDeliveryResult): 'sent' | 'scheduled' | 'failed' | 'pending' {
  if (result.emailSent) return 'sent';
  if (result.scheduled) return 'scheduled';
  if (result.emailFailed) return 'failed';
  return 'pending';
}
export function giftDeliveryPollInterval(result: GiftDeliveryResult, startedAt: number, now = Date.now()): number | false {
  return giftDeliveryState(result) === 'pending' && now - startedAt < 30_000 ? 2_000 : false;
}
