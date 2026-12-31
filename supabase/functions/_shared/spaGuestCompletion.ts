import { spaCancellationExempt, SPA_CANCELLATION_SMS } from './spaCancellationPolicy.ts';
// @ts-ignore Deno resolves URL type imports at deployment.
import type Stripe from 'https://esm.sh/stripe@18.5.0';
// @ts-ignore Deno resolves npm specifiers at deployment.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

export function guestAccountSetupUrl(email: string) {
  const q = new URLSearchParams({ mode: 'signup', email, redirect: '/portal/bookings', from: 'spa-booking' });
  return `https://stormwellnessclub.com/auth?${q.toString()}`;
}

/** Called only with a Stripe-retrieved intent or a signature-verified webhook event. */
export async function completeSpaGuestCheckout(admin: SupabaseClient, pi: Stripe.PaymentIntent, token?: string) {
  const { data: c, error } = await admin.from('spa_guest_checkouts').select('*').eq('payment_intent_id', pi.id).single();
  if (error || !c || !c.appointment_id || pi.status !== 'succeeded' || pi.currency !== 'usd' || pi.amount !== c.amount_cents || pi.amount_received !== c.amount_cents) throw new Error('Payment has not been confirmed');
  if(c.status==='booked') return finishGuestCheckout(admin,c,typeof pi.customer==='string'?pi.customer:pi.customer?.id ?? null,token);
  // Card money collected for the service: the full price, or only the part a gift card did not cover.
  const base = Number(c.member_price ?? c.service_price);
  const cardPart = c.deposit_cents>0 ? c.deposit_cents/100 : Math.max(0, Math.round((base * 100 - (c.covered_cents ?? 0))) / 100);
  const {data:existing}=await admin.from('spa_appointments').select('covered_checkout').eq('id',c.appointment_id).single();
  const { error: appointmentError } = await admin.from('spa_appointments').update({ amount_paid: cardPart,deposit_cents:c.deposit_cents ?? 0,deposit_payment_intent_id:c.deposit_cents>0?pi.id:null,payment_choice:c.payment_choice ?? 'full',...(c.coupon_kind?{covered_checkout:{...(existing?.covered_checkout ?? {}),service_amount:(c.covered_cents ?? 0)/100,amount_paid:cardPart,payment_method:'card',...(c.coupon_kind==='gift_card'?{}:{voucher_code:c.coupon_code})}}:{}) }).eq('id', c.appointment_id).eq('payment_intent_id', pi.id);
  if (appointmentError) throw appointmentError;
  return finishGuestCheckout(admin, c, typeof pi.customer === 'string' ? pi.customer : pi.customer?.id ?? null, token);
}

/** Fully covered by a voucher/gift card: the card was only saved (Stripe-verified SetupIntent), nothing charged. */
export async function completeSpaGuestSetupCheckout(admin: SupabaseClient, si: Stripe.SetupIntent, token?: string) {
  const { data: c, error } = await admin.from('spa_guest_checkouts').select('*').eq('setup_intent_id', si.id).single();
  if (error || !c || !c.appointment_id || si.status !== 'succeeded' || c.amount_cents !== 0) throw new Error('Card has not been saved');
  return finishGuestCheckout(admin, c, typeof si.customer === 'string' ? si.customer : si.customer?.id ?? null, token);
}

// deno-lint-ignore no-explicit-any
async function finishGuestCheckout(admin: SupabaseClient, c: any, customerId: string | null, _token?: string) {
  const { error: checkoutError } = await admin.from('spa_guest_checkouts').update({ status: 'booked' }).eq('id', c.id);
  if (checkoutError) throw checkoutError;

  // A verified account may attach its new card, never an unrelated same-email customer.
  if (c.user_id && customerId) {
    const { data: auth } = await admin.auth.admin.getUserById(c.user_id);
    if (auth?.user?.email_confirmed_at && auth.user.email?.toLowerCase() === c.guest_email) {
      await admin.from('non_member_profiles').update({ stripe_customer_id: customerId }).eq('user_id', c.user_id).is('stripe_customer_id', null);
    }
  }
  if (c.sms_opt_in && c.status !== 'booked') {
    const { data: optedOut } = await admin.from('profiles').select('id').eq('phone', c.guest_phone).not('sms_opt_out_at','is',null).limit(1);
    if (!optedOut?.length) {
      await admin.from('spa_guest_sms_consent').upsert({ phone: c.guest_phone, opted_in: true, updated_at: new Date().toISOString() });
      await admin.from('sms_consent_log').insert({ user_id: c.user_id, phone: c.guest_phone, action: 'opt_in', source: 'spa_guest_checkout', disclosure_version: 'v1' });
    }
  }
  // Notification claiming prevents webhook/client completion races from sending twice.
  const { data: claimed } = await admin.from('spa_guest_checkouts').update({ notified_at: new Date().toISOString() }).eq('id', c.id).is('notified_at',null).select('id');
  if (claimed?.length) {
    const { data: appointment } = await admin.from('spa_appointments').select('service_name,service_category,duration_minutes').eq('id',c.appointment_id).single();
    const date = new Date(`${c.appointment_date}T12:00:00Z`).toLocaleDateString('en-US',{ timeZone: 'America/Detroit', weekday:'short',month:'short',day:'numeric' });
    const [hh,mm] = c.appointment_time.split(':'); const h = Number(hh);
    const time = `${h % 12 || 12}:${mm} ${h >= 12 ? 'PM' : 'AM'}`;
    const wrap = /wrap/i.test(`${appointment?.service_category} ${appointment?.service_name}`);
    const sculpt=appointment?.service_category==='Aella Body Lab';
    const needsIntake = sculpt || wrap || /massage|body/i.test(`${appointment?.service_category} ${appointment?.service_name}`);
    // Mint a separate hashed capability for the email; never store the plaintext token.
    const emailToken = Array.from(crypto.getRandomValues(new Uint8Array(32))).map(v=>v.toString(16).padStart(2,'0')).join('');
    const emailHash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(emailToken)))).map(v=>v.toString(16).padStart(2,'0')).join('');
    const {error:linkError} = await admin.from('spa_guest_checkouts').update({email_access_hash:emailHash}).eq('id',c.id);
    if (linkError) throw linkError;
    const intakeUrlPath = `/spa?guestCheckout=${c.id}#guestAccess=${emailToken}`;
    // Guests without an account get one clear link: email pre-filled, they only choose a password.
    const accountSetupUrl = c.user_id ? null : guestAccountSetupUrl(c.guest_email);
    const results = await Promise.allSettled([
      admin.functions.invoke('send-email',{ body: { type:'spa_appointment_confirmation',to:c.guest_email,data:{ service:appointment?.service_name,date,time,duration:appointment?.duration_minutes,needsIntake,intakeKind:sculpt?'sculpt':wrap?'body_wrap':'massage',intakeUrlPath,bookingsPath:'/portal/bookings',needsCard:false,guestCheckout:true,accountSetupUrl,depositCents:c.deposit_cents ?? 0 } } }),
      c.sms_opt_in ? admin.functions.invoke('send-sms',{ body:{ to:{phone:c.guest_phone,userId:c.user_id || undefined},templateKey:'appointment-confirmation',variables:{ service:appointment?.service_name,date,time,provider:'Storm Wellness Club' },idempotencyKey:`spa-confirmation-${c.appointment_id}`,metadata:{source:'spa_guest_checkout',appointmentId:c.appointment_id} } }) : Promise.resolve(),
      c.sms_opt_in && !spaCancellationExempt(appointment?.service_name ?? '') ? admin.functions.invoke('send-sms',{body:{to:{phone:c.guest_phone,userId:c.user_id || undefined},templateKey:'admin-custom',variables:{customBody:`Storm Wellness Club: ${SPA_CANCELLATION_SMS} Reply STOP to opt out.`},idempotencyKey:`spa-policy-note-${c.appointment_id}`,metadata:{source:'spa_guest_checkout',appointmentId:c.appointment_id}}}) : Promise.resolve(),
      c.sms_opt_in && accountSetupUrl ? admin.functions.invoke('send-sms',{ body:{ to:{phone:c.guest_phone},templateKey:'admin-custom',variables:{ customBody:`Storm Wellness Club: Your spa visit is booked. Set up your account with ${c.guest_email} to manage it: ${accountSetupUrl} Reply STOP to opt out.` },idempotencyKey:`spa-account-setup-${c.appointment_id}`,metadata:{source:'spa_guest_checkout',appointmentId:c.appointment_id} } }) : Promise.resolve(),
    ]);
    if (results[0].status === 'rejected' || (results[0].status === 'fulfilled' && results[0].value?.error)) await admin.from('spa_guest_checkouts').update({notified_at:null}).eq('id',c.id);
  }
  return c.appointment_id as string;
}