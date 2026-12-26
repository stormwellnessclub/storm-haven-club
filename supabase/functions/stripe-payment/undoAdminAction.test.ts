// @vitest-environment node
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { describe, expect, it, vi } from 'vitest';
const source = readFileSync(new URL('./index.ts', import.meta.url), 'utf8');
const start = source.indexOf("      case 'undo_admin_action': {");
const end = source.indexOf("      case 'log_card_setup_failure': {", start);
const code = ts.transpileModule(`async function run(d) {
 const {body,user,stripe,supabase,corsHeaders,logStep,copyRefundToRecords}=d;
 switch('undo_admin_action'){${source.slice(start,end)}}
}`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
const run = new Function(`${code}; return run;`)();
function fixture(role = 'super_admin') {
 const writes: any[] = [];
 const member = { user_id: 'client', stripe_customer_id: 'cus_client' };
 const entry = { id:'entry', can_undo:true, member_id:'member', action_type:'sell_class_package', action_data:{payment_intent_id:'pi_client',charge_amount:5000,pass_id:'pass'} };
 const stripe = { paymentIntents:{retrieve:vi.fn(async()=>({customer:'cus_client',amount_received:5000}))},refunds:{create:vi.fn(async()=>({id:'re_test',amount:5000,status:'succeeded'}))} };
 const supabase = { from(table:string) {
  const result = {data:table==='user_roles'?[{role}]:table==='admin_action_log'?entry:member,error:null};
  const q:any={select:()=>q,eq:()=>q,single:async()=>result,maybeSingle:async()=>result,update:(v:any)=>{writes.push({table,value:v});return q;},then:(ok:any,bad:any)=>Promise.resolve(result).then(ok,bad)};return q;
 }};
 const d = {body:{actionLogId:'entry',includeRefund:true},user:{id:'owner'},stripe,supabase,corsHeaders:{},logStep:vi.fn(),copyRefundToRecords:vi.fn()};
 return { ...d,entry,member,writes,call:()=>run(d) };
}
describe('undo refund safety (isolated actual handler; no live writes)',()=>{
 it.each(['admin','manager'])('refuses %s refund before changing the sale',async role=>{
  const f=fixture(role);await expect(f.call()).rejects.toThrow('Only the owner');expect(f.writes).toEqual([]);expect(f.stripe.refunds.create).not.toHaveBeenCalled();
 });
 it('keeps undo available when Stripe refuses the refund',async()=>{
  const f=fixture();f.stripe.refunds.create.mockRejectedValueOnce(new Error('Stripe unavailable'));await expect(f.call()).rejects.toThrow('Stripe unavailable');expect(f.writes).toEqual([]);
 });
 it.each(['failed','canceled'])('does not mark a %s refund successful',async status=>{
  const f=fixture();f.stripe.refunds.create.mockResolvedValueOnce({id:'re_test',amount:5000,status});await expect(f.call()).rejects.toThrow('Refund was not accepted');expect(f.writes).toEqual([]);
 });
 it.each(['succeeded','pending'])('returns the actual %s refund status and uses a retry key',async status=>{
  const f=fixture();f.stripe.refunds.create.mockResolvedValueOnce({id:'re_test',amount:5000,status});expect(await(await f.call()).json()).toMatchObject({success:true,refund:{id:'re_test',status}});expect(f.stripe.refunds.create).toHaveBeenCalledWith({payment_intent:'pi_client',amount:5000},{idempotencyKey:'undo-admin-action-refund-entry'});expect(f.copyRefundToRecords).toHaveBeenCalledWith(f.supabase,f.stripe,'pi_client');expect(f.writes).toContainEqual({table:'admin_action_log',value:expect.objectContaining({undone_by:'owner'})});
 });
 it('allows staff undo without claiming a refund',async()=>{
  const f=fixture('admin');f.body.includeRefund=false;expect(await(await f.call()).json()).toMatchObject({success:true,refund:null});expect(f.stripe.refunds.create).not.toHaveBeenCalled();
 });
 it.each(['missing payment','missing customer','wrong customer','own account','invalid amount'])('rejects %s before sale changes',async reason=>{
  const f=fixture();if(reason==='missing payment') delete (f.entry.action_data as any).payment_intent_id;
  if(reason==='missing customer') f.member.stripe_customer_id='';
  if(reason==='wrong customer') f.member.stripe_customer_id='cus_other';
  if(reason==='own account') f.member.user_id='owner';
  if(reason==='invalid amount') f.entry.action_data.charge_amount=6000;
  await expect(f.call()).rejects.toThrow();expect(f.writes).toEqual([]);expect(f.stripe.refunds.create).not.toHaveBeenCalled();
 });
});
