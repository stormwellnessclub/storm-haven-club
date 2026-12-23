// @vitest-environment node
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { describe, expect, it, vi } from 'vitest';

// Run the actual switch in isolation. No network, Stripe charges or client messages.
const source = readFileSync(new URL('./index.ts', import.meta.url), 'utf8');
const start = source.indexOf("      case 'create_nonmember_setup_intent': {");
const end = source.indexOf("      case 'admin_import_stripe_class_passes': {", start);
const code = ts.transpileModule(`async function run(d) {
 const {action,body,user,stripe,supabase,req,corsHeaders,logStep,getOrCreateCustomer,
 selectChargePaymentMethod,calculateProcessingFee,createProcessingFeeLineItem,
 STRIPE_PRODUCTS,auditPrivileged,recordFailedPosCharge,formatDeclineMessage}=d;
 switch(action){${source.slice(start,end)} default: throw new Error('Unknown action: '+action);}
}`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
const run = new Function(`${code}; return run;`)();
const uid = '11111111-1111-4111-8111-111111111111';
function fixture(role = 'admin') {
 const writes: any[] = [];
 const profile = {email:'test@example.invalid',first_name:'Test',stripe_customer_id:'cus_own'};
 const card = {id:'pm_own',customer:'cus_own',card:{brand:'visa',last4:'4242'}};
 const supabase = {
  functions:{invoke:vi.fn(async()=>({error:null}))},
  from(table:string){
   const result={data:table==='user_roles'?[{role}]:profile,error:null};
   const q:any={select:()=>q,eq:()=>q,maybeSingle:async()=>result,
    then:(ok:any,bad:any)=>Promise.resolve(result).then(ok,bad)};
   for(const op of ['insert','update','upsert']) q[op]=(value:any)=>{writes.push({table,value});return q;};
   return q;
  },
 };
 const stripe={
  setupIntents:{create:vi.fn(async()=>({id:'seti_saved',client_secret:'setup_secret'})),
   retrieve:vi.fn(async()=>({status:'succeeded',customer:'cus_own',payment_method:'pm_own'}))},
  paymentIntents:{create:vi.fn(async()=>({id:'pi_test',status:'succeeded'}))},
  customers:{retrieve:vi.fn(async()=>({invoice_settings:{default_payment_method:'pm_own'}})),update:vi.fn(async()=>({}))},
  paymentMethods:{list:vi.fn(async()=>({data:[card]})),retrieve:vi.fn(async()=>card)},
  prices:{retrieve:vi.fn(async()=>({unit_amount:5000}))},
  checkout:{sessions:{create:vi.fn(async()=>({id:'cs_test',setup_intent:'seti_link',url:'https://example.invalid',client_secret:'checkout_secret'}))}},
 };
 const d={user:{id:uid,email:profile.email},supabase,stripe,
  req:new Request('https://example.invalid',{headers:{origin:'https://example.invalid'}}),corsHeaders:{},
  logStep:vi.fn(),getOrCreateCustomer:async()=>'cus_own',selectChargePaymentMethod:async()=>card,
  calculateProcessingFee:(n:number)=>Math.ceil((n+30)/.971)-n,createProcessingFeeLineItem:async()=>null,
  STRIPE_PRODUCTS:{guestAddons:{rlt20:'price_red',cryo:'price_cryo'}},auditPrivileged:vi.fn(),
  recordFailedPosCharge:vi.fn(),formatDeclineMessage:()=> 'Card declined'};
 return {...d,writes,call:(action:string,body:any={})=>run({...d,action,body})};
}
describe('non-member payment action restoration',()=>{
 it('returns a setup secret and audits the client card without charging',async()=>{
  const f=fixture();
  expect(await(await f.call('create_nonmember_setup_intent')).json()).toEqual({clientSecret:'setup_secret',customerId:'cus_own'});
  expect(f.writes).toContainEqual({table:'card_setup_attempts',value:expect.objectContaining({stripe_setup_intent:'seti_saved',source:'nonmember_portal'})});
  expect(f.stripe.paymentIntents.create).not.toHaveBeenCalled();
  expect(f.supabase.functions.invoke).not.toHaveBeenCalled();
 });
 it.each(['sync_nonmember_card_metadata','list_nonmember_payment_methods','admin_refresh_nonmember_card'])('returns card details for %s',async action=>{
  const result=await(await fixture().call(action,{userId:uid})).json();
  if(action==='list_nonmember_payment_methods') expect(result).toMatchObject({hasPaymentMethod:true,paymentMethods:[{id:'pm_own',isDefault:true}]});
  else expect(result).toMatchObject({success:true,card_last4:'4242'});
 });
 it('does not double-add the processing fee to a POS charge',async()=>{
  const f=fixture();
  expect(await(await f.call('charge_nonmember_saved_card',{amount:11000,description:'Cafe',paymentMethodId:'pm_own',processingFee:350,chargeType:'pos'})).json()).toMatchObject({success:true});
  expect(f.stripe.paymentIntents.create).toHaveBeenCalledWith(expect.objectContaining({amount:11000,customer:'cus_own',payment_method:'pm_own'}));
 });
 it('refuses a card owned by another customer before charging',async()=>{
  const f=fixture();f.stripe.paymentMethods.retrieve.mockResolvedValueOnce({customer:'cus_other'} as any);
  await expect(f.call('charge_nonmember_saved_card',{amount:1000,description:'Cafe',paymentMethodId:'pm_other'})).rejects.toThrow('Payment profile mismatch');
  expect(f.stripe.paymentIntents.create).not.toHaveBeenCalled();
 });
 it('returns a decline as HTTP 200 without retrying',async()=>{
  const f=fixture();f.stripe.paymentIntents.create.mockRejectedValueOnce({message:'Declined',decline_code:'do_not_honor'});
  const response=await f.call('charge_nonmember_saved_card',{amount:1000,description:'Cafe'});
  expect(response.status).toBe(200);expect(await response.json()).toMatchObject({success:false,decline_code:'do_not_honor'});
  expect(f.stripe.paymentIntents.create).toHaveBeenCalledTimes(1);
 });
 it.each([
  ['create_recovery_checkout',{serviceName:'rlt20',embedded:true}],
  ['create_wellness_credit_checkout',{creditType:'red_light',quantity:6}],
 ])('opens embedded %s',async(action,body)=>{
  const f=fixture();expect(await(await f.call(action as string,body)).json()).toEqual({clientSecret:'checkout_secret'});
  expect(f.stripe.checkout.sessions.create).toHaveBeenCalledWith(expect.objectContaining({mode:'payment',ui_mode:'embedded'}));
 });
 it('allows staff card entry without a charge',async()=>{
  const f=fixture();
  expect(await(await f.call('admin_create_nonmember_setup_intent',{userId:uid})).json()).toMatchObject({success:true,clientSecret:'setup_secret'});
  expect(await(await f.call('admin_finish_nonmember_card_entry',{userId:uid,setupIntentId:'seti_saved'})).json()).toMatchObject({success:true,card_last4:'4242'});
  expect(f.stripe.paymentIntents.create).not.toHaveBeenCalled();
 });
 it('rejects finishing another customer’s card setup',async()=>{
  const f=fixture();f.stripe.setupIntents.retrieve.mockResolvedValueOnce({status:'succeeded',customer:'cus_other',payment_method:'pm_other'});
  await expect(f.call('admin_finish_nonmember_card_entry',{userId:uid,setupIntentId:'seti_other'})).rejects.toThrow('Card was not saved');
  expect(f.stripe.customers.update).not.toHaveBeenCalled();
 });
 it('tracks the setup-only staff email link under its SetupIntent',async()=>{
  const f=fixture();expect(await(await f.call('admin_send_nonmember_card_setup_link',{userId:uid})).json()).toMatchObject({success:true,emailSent:true});
  expect(f.stripe.checkout.sessions.create).toHaveBeenCalledWith(expect.objectContaining({mode:'setup'}));
  expect(f.writes).toContainEqual({table:'card_setup_attempts',value:expect.objectContaining({stripe_setup_intent:'seti_link',source:'admin_nonmember_link',metadata:expect.objectContaining({checkout_session_id:'cs_test'})})});
  expect(f.stripe.paymentIntents.create).not.toHaveBeenCalled();
 });
 it.each(['admin_refresh_nonmember_card','admin_create_nonmember_setup_intent','admin_finish_nonmember_card_entry','admin_send_nonmember_card_setup_link'])('refuses non-staff %s',async action=>{
  const f=fixture('member');await expect(f.call(action,{userId:uid,setupIntentId:'seti_saved'})).rejects.toThrow('Unauthorized');
  expect(f.stripe.setupIntents.create).not.toHaveBeenCalled();expect(f.stripe.checkout.sessions.create).not.toHaveBeenCalled();expect(f.supabase.functions.invoke).not.toHaveBeenCalled();
 });
});