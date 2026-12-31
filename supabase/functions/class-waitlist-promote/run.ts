export type Attempt = { id: string; state: string; payment_intent_id?: string | null; booking_id?: string | null; amount_cents: number; lease_token?: string; acquired?: boolean; error?: string };
export type Intent = { id: string; status: string };
export type Dependencies = {
 intent: (create: boolean) => Promise<Intent | null>;
 remember: (id: string) => Promise<void>;
 confirm: (id: string) => Promise<Intent>;
 retrieve: (id: string) => Promise<Intent>;
 finish: (id: string) => Promise<any>;
 recovering: () => Promise<Attempt>;
 refund: (id: string) => Promise<{ id: string; status: string | null }>;
 cancel: (id: string) => Promise<Intent>;
 record: (state: string, error: string | null, refundId?: string) => Promise<void>;
};
const success = (a: Attempt) => ({ success: true, booking_id: a.booking_id, already_existed: true, amount_cents: 0 });
export async function runCardPromotion(a: Attempt, d: Dependencies, recover = false) {
 if (a.state === 'completed') return success(a);
 if (a.state === 'refunded' || a.state === 'failed') return { success: false, error: a.error || 'This attempt ended without a booking. No new charge was made.', payment_state: a.state };
 if (!a.acquired) return { success: false, error: 'This promotion is being checked. Do not charge again; retry to check its result.', payment_state: 'checking' };
 let pi: Intent | null = null;
 let reason = 'Promotion was interrupted';
 try {
  pi = await d.intent(!recover && a.state !== 'recovery');
  if (!pi) {
   await d.record('failed', 'No booking was made and no card payment was collected.');
   return { success: false, error: 'No booking was made and no card payment was collected.', payment_state: 'failed' };
  }
  await d.remember(pi.id); // Unconfirmed intent is durable BEFORE money can move.
  if (!recover && a.state !== 'recovery') {
   if (pi.status === 'requires_confirmation') {
    try { pi = await d.confirm(pi.id); }
    catch (e) { reason = e instanceof Error ? e.message : 'Payment confirmation failed'; pi = await d.retrieve(pi.id); }
   }
   if (pi.status === 'succeeded') {
    try { return await d.finish(pi.id); }
    catch (e) { reason = e instanceof Error ? e.message : 'Booking could not be confirmed'; }
   } else reason = `Card payment ${pi.status}; booking was not saved`;
  }
 } catch (e) { reason = e instanceof Error ? e.message : 'Payment outcome could not be checked'; }
 // Serialize recovery against finalization; an ambiguous finished RPC is read back first.
 const current = await d.recovering();
 if (current.state === 'completed') return success(current);
 try {
  if (!pi && current.payment_intent_id) pi = await d.retrieve(current.payment_intent_id);
  if (!pi) {
   // Creation never confirms a card. An unrecorded creation cannot have collected money.
   await d.record('failed', `${reason}. No card was charged.`);
   return { success: false, error: `${reason}. No card was charged.`, payment_state: 'failed' };
  }
  pi = await d.retrieve(pi.id);
  if (pi.status === 'succeeded') {
   const r = await d.refund(pi.id);
   if (r.status !== 'succeeded') throw new Error(`Refund ${r.status || 'not confirmed'}`);
   const error = `${reason}. No booking was made. The full card charge, including its processing fee, was refunded.`;
   await d.record('refunded', error, r.id);
   return { success: false, error, payment_state: 'refunded' };
  }
  if (pi.status !== 'canceled') pi = await d.cancel(pi.id);
  if (pi.status !== 'canceled') throw new Error('Payment cancellation is not confirmed');
  const error = `${reason}. No booking was made and no card charge was collected.`;
  await d.record('failed', error);
  return { success: false, error, payment_state: 'failed' };
 } catch {
  const error = `${reason}. No booking is confirmed. The card payment or refund still needs verification; do not charge again. Retry to check recovery.`;
  await d.record('recovery', error);
  return { success: false, error, payment_state: 'recovery' };
 }
}
