// @vitest-environment node
import {it,expect} from 'vitest';
import {completeSpaGuestCheckout} from '../../supabase/functions/_shared/spaGuestCompletion';
function fake(c:any,a:any){
 const updates:any[]=[]; const sent:any[]=[];
 const admin:any={from:(table:string)=>{let patch:any=null;const chain:any={select:()=>chain,eq:()=>chain,is:()=>chain,not:()=>chain,limit:()=>chain,update:(v:any)=>{patch=v;updates.push({table,patch:v});return chain;},single:async()=>({data:table==='spa_guest_checkouts'?c:a,error:null}),then:(fn:any)=>Promise.resolve({data:[],error:null}).then(fn)};return chain;},functions:{invoke:async(...args:any[])=>{sent.push(args);return {data:{},error:null};}}};
 return {admin,updates,sent};
}
it('a verified $50 capture records only $50 paid and retains gift details',async()=>{
 const c={id:'c',appointment_id:'a',amount_cents:5000,deposit_cents:5000,payment_choice:'deposit',service_price:195,covered_cents:4500,coupon_kind:'gift_card',status:'reserved',sms_opt_in:false};
 const f=fake(c,{covered_checkout:{gift_card_code:'STORM-GIFT',gift_card_value:45}});
 await completeSpaGuestCheckout(f.admin,{id:'pi',amount:5000,amount_received:5000,currency:'usd',status:'succeeded',customer:null} as any);
 expect(f.updates.find(u=>u.table==='spa_appointments').patch).toMatchObject({amount_paid:50,deposit_cents:5000,deposit_payment_intent_id:'pi',payment_choice:'deposit',covered_checkout:{gift_card_code:'STORM-GIFT',gift_card_value:45,service_amount:45,amount_paid:50}});
 expect(f.sent).toHaveLength(0);
});
it('replayed confirmations never replace the final checkout amount with the original hold',async()=>{
 const f=fake({id:'c',appointment_id:'a',amount_cents:5000,deposit_cents:5000,status:'booked'}, {amount_paid:195});
 await completeSpaGuestCheckout(f.admin,{id:'pi',amount:5000,amount_received:5000,currency:'usd',status:'succeeded',customer:null} as any);
 expect(f.updates.filter(u=>u.table==='spa_appointments')).toHaveLength(0);
});
it('unverified capture cannot create a paid hold',async()=>{
 const f=fake({appointment_id:'a',amount_cents:5000},{});
 await expect(completeSpaGuestCheckout(f.admin,{id:'pi',amount:5000,amount_received:0,currency:'usd',status:'requires_capture'} as any)).rejects.toThrow('not been confirmed');
 expect(f.updates).toHaveLength(0);
});
