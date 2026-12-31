import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.2';
import Stripe from 'https://esm.sh/stripe@18.5.0';
import { z } from 'https://esm.sh/zod@3.25.76';
import { isValidInternalToken, presentedInternalToken } from '../_shared/internalTaskToken.ts';
import { selectChargePaymentMethod } from '../_shared/paymentMethods.ts';
import { syncPaymentIntentRefund } from '../_shared/refundSync.ts';
import { runCardPromotion } from './run.ts';
const input = z.discriminatedUnion('action',[
 z.object({action:z.literal('promote'),waitlistId:z.string().uuid(),rate:z.enum(['member','nonmember'])}),
 z.object({action:z.literal('recover'),attemptId:z.string().uuid()})
]);
const response = (data: unknown, status=200) => new Response(JSON.stringify(data),{status,headers:{...corsHeaders,'Content-Type':'application/json'}});
Deno.serve(async req => {
 if(req.method==='OPTIONS') return new Response('ok',{headers:corsHeaders});
 try {
  const parsed=input.safeParse(await req.json());
  if(!parsed.success) return response({success:false,error:'Invalid promotion request'},400);
  const body=parsed.data, url=Deno.env.get('SUPABASE_URL')!, key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const admin=createClient(url,key,{auth:{persistSession:false}});
  let attempt:any;
  const recovering=body.action==='recover';
  if(recovering) {
   if(!await isValidInternalToken(presentedInternalToken(req))) return response({success:false,error:'Unauthorized'},401);
   const r=await admin.from('class_waitlist_card_attempts').select('*').eq('id',body.attemptId).single();
   if(r.error) throw r.error; attempt=r.data;
  } else {
   const auth=req.headers.get('Authorization')||'';
   const {data,error}=await admin.auth.getUser(auth.replace(/^Bearer\s+/i,''));
   if(error||!data.user) return response({success:false,error:'Sign in required'},401);
   const client=createClient(url,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:auth}},auth:{persistSession:false}});
   const r=await client.rpc('reserve_class_waitlist_card',{p_waitlist_id:body.waitlistId,p_rate:body.rate});
   if(r.error) return response({success:false,error:r.error.message,payment_state:'not_charged'});
   attempt=r.data;
   if(attempt.state==='completed'&&!attempt.id) return response({success:true,booking_id:attempt.booking_id,already_existed:true,amount_cents:0});
  }
  const claimed=await admin.rpc('claim_class_waitlist_card',{p_id:attempt.id,p_recover:recovering});
  if(claimed.error) throw claimed.error;
  attempt=claimed.data;
  const stripe=new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!);
  const patch=async(values:any)=>{
   const r=await admin.from('class_waitlist_card_attempts').update({...values,updated_at:new Date().toISOString()})
    .eq('id',attempt.id).eq('lease_token',attempt.lease_token).not('state','in','(completed,refunded,failed)').select('*').single();
   if(r.error) throw r.error;return r.data;
  };
  const result=await runCardPromotion(attempt,{
   intent:async(create)=>{
    if(attempt.payment_intent_id) return await stripe.paymentIntents.retrieve(attempt.payment_intent_id);
    if(!create) return null;
    // Customer ownership is linked account identity, never an email match.
    const m=await admin.from('members').select('id,stripe_customer_id').eq('user_id',attempt.user_id).not('stripe_customer_id','is',null).limit(1).maybeSingle();
    if(m.error) throw m.error;
    let customer=m.data?.stripe_customer_id;
    if(!customer) {
     const n=await admin.from('non_member_profiles').select('stripe_customer_id').eq('user_id',attempt.user_id).maybeSingle();
     if(n.error) throw n.error;customer=n.data?.stripe_customer_id;
    }
    if(!customer) throw new Error('No linked card account on file. Add a card before promotion.');
    const card=await selectChargePaymentMethod(stripe,customer,null);
    if(!card) throw new Error('No card on file');
    const s=await admin.from('class_sessions').select('session_date,class_types(name)').eq('id',attempt.session_id).single();
    if(s.error) throw s.error;
    const total=Math.ceil((attempt.amount_cents+30)/0.971);
    return await stripe.paymentIntents.create({amount:total,currency:'usd',customer,payment_method:card.id,
     description:`Drop-in: ${(s.data.class_types as any)?.name||'Class'} on ${s.data.session_date} (waitlist promotion)`,
     metadata:{type:'admin_user_charge',source:'safe_waitlist_promotion',user_id:attempt.user_id,charged_by:attempt.staff_id,
      class_card_attempt_id:attempt.id,waitlist_id:attempt.waitlist_id,session_id:attempt.session_id,base_amount:String(attempt.amount_cents),processing_fee:String(total-attempt.amount_cents)}
    },{idempotencyKey:`class-card-create-${attempt.id}`});
   },
   remember:async(id)=>{await patch({payment_intent_id:id});attempt.payment_intent_id=id;},
   confirm:async(id)=>await stripe.paymentIntents.confirm(id,{off_session:true},{idempotencyKey:`class-card-confirm-${attempt.id}`}),
   retrieve:async(id)=>await stripe.paymentIntents.retrieve(id),
   finish:async(id)=>{
    const pi=await stripe.paymentIntents.retrieve(id);
    if(pi.status!=='succeeded'||pi.metadata.class_card_attempt_id!==attempt.id||pi.amount<attempt.amount_cents) throw new Error('Promotion payment is not verified');
    const existing=await admin.from('manual_charges').select('id').eq('stripe_payment_intent_id',id).maybeSingle();
    if(existing.error) throw existing.error;
    if(!existing.data){
     const c=await admin.from('manual_charges').insert({user_id:attempt.user_id,amount:pi.amount,description:pi.description,status:'succeeded',stripe_payment_intent_id:id,charged_by:attempt.staff_id,metadata:{...pi.metadata}});
     if(c.error) throw c.error;
    }
    const r=await admin.rpc('finish_class_waitlist_card',{p_id:attempt.id,p_payment_intent_id:id,p_lease_token:attempt.lease_token});
    if(r.error) throw r.error;return r.data;
   },
   recovering:async()=>{
    const r=await admin.from('class_waitlist_card_attempts').select('*').eq('id',attempt.id).single();
    if(r.error) throw r.error;
    if(r.data.state==='completed') return r.data;
    const changed=await admin.from('class_waitlist_card_attempts').update({state:'recovery',updated_at:new Date().toISOString()})
      .eq('id',attempt.id).eq('lease_token',attempt.lease_token).in('state',['processing','recovery']).select('*').maybeSingle();
    if(changed.error) throw changed.error;
    if(changed.data) return changed.data;
    const latest=await admin.from('class_waitlist_card_attempts').select('*').eq('id',attempt.id).single();
    if(latest.error) throw latest.error;
    if(latest.data.state==='completed') return latest.data;
    throw new Error('Another worker is checking this payment; do not charge again');
   },
   refund:async(id)=>{
    const pi=await stripe.paymentIntents.retrieve(id);
    if(pi.metadata.class_card_attempt_id!==attempt.id) throw new Error('Payment does not belong to this promotion');
    const r=await stripe.refunds.create({payment_intent:id,reason:'requested_by_customer',metadata:{reason:'class_waitlist_booking_failed',class_card_attempt_id:attempt.id}},{idempotencyKey:`class-card-refund-${attempt.id}`});
    const latest=await stripe.refunds.retrieve(r.id);
    await syncPaymentIntentRefund(admin,stripe,id);return latest;
   },
   cancel:async(id)=>await stripe.paymentIntents.cancel(id,{}, {idempotencyKey:`class-card-cancel-${attempt.id}`}),
   record:async(state,error,refundId)=>{
    await patch({state,error,lease_until:null,...(refundId?{refund_id:refundId}:{})});
    if(state==='recovery'){
     const r=await admin.rpc('arm_class_waitlist_card_recovery',{p_id:attempt.id,p_at:new Date(Date.now()+3600000).toISOString()});
     if(r.error) throw r.error;
    }
   }
  },recovering);
  return response(result);
 } catch(e){
  console.error('[class-waitlist-promote]',e instanceof Error?e.message:'Promotion failed');
  return response({success:false,error:'Promotion could not be verified. Do not charge again; retry to check the recorded outcome.',payment_state:'checking'});
 }
});
