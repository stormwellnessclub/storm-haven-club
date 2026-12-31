// @vitest-environment node
import { it, expect, vi } from 'vitest';
import { runCardPromotion, type Attempt, type Dependencies } from './run';
const a: Attempt={id:'attempt',state:'processing',amount_cents:3500,acquired:true,lease_token:'lease'};
function deps(overrides:Partial<Dependencies>={}) {
 const d:Dependencies={intent:vi.fn(async()=>({id:'pi',status:'requires_confirmation'})),remember:vi.fn(async()=>{}),confirm:vi.fn(async()=>({id:'pi',status:'succeeded'})),retrieve:vi.fn(async()=>({id:'pi',status:'succeeded'})),finish:vi.fn(async()=>({success:true,booking_id:'b',amount_cents:3500})),recovering:vi.fn(async()=>({...a,state:'recovery',payment_intent_id:'pi'})),refund:vi.fn(async()=>({id:'refund',status:'succeeded'})),cancel:vi.fn(async()=>({id:'pi',status:'canceled'})),record:vi.fn(async()=>{}),...overrides};return d;
}
it('stores the unconfirmed intent before confirming payment and saving booking',async()=>{
 const d=deps();const r=await runCardPromotion(a,d);expect(r.booking_id).toBe('b');expect(vi.mocked(d.remember).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(d.confirm).mock.invocationCallOrder[0]);expect(vi.mocked(d.confirm).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(d.finish).mock.invocationCallOrder[0]);expect(d.refund).not.toHaveBeenCalled();
});
it('full class or any booking refusal refunds the whole payment and does not report promotion',async()=>{
 const d=deps({finish:vi.fn(async()=>{throw new Error('Class is full')})});const r=await runCardPromotion(a,d);expect(r.success).toBe(false);expect(r.error).toContain('Class is full');expect(r.payment_state).toBe('refunded');expect(d.refund).toHaveBeenCalledWith('pi');expect(d.record).toHaveBeenCalledWith('refunded',expect.stringContaining('processing fee'),'refund');
});
it('an ambiguous booking response is reconciled before any refund',async()=>{
 const d=deps({finish:vi.fn(async()=>{throw new Error('Connection lost')}),recovering:vi.fn(async()=>({...a,state:'completed',booking_id:'b'}))});const r=await runCardPromotion(a,d);expect(r.booking_id).toBe('b');expect(r.already_existed).toBe(true);expect(d.refund).not.toHaveBeenCalled();
});
it('a declined payment is cancelled without creating a booking or reporting a charge',async()=>{
 const d=deps({confirm:vi.fn(async()=>{throw new Error('Card declined')}),retrieve:vi.fn(async()=>({id:'pi',status:'requires_payment_method'}))});const r=await runCardPromotion(a,d);expect(r.payment_state).toBe('failed');expect(r.error).toContain('no card charge');expect(d.finish).not.toHaveBeenCalled();expect(d.refund).not.toHaveBeenCalled();
});
it('an ambiguous confirmation retrieves the same intent instead of charging again',async()=>{
 const d=deps({confirm:vi.fn(async()=>{throw new Error('Connection lost')})});const r=await runCardPromotion(a,d);expect(r.success).toBe(true);expect(d.retrieve).toHaveBeenCalledWith('pi');expect(d.confirm).toHaveBeenCalledTimes(1);
});
it('a failed refund remains visibly unresolved and can retry without a new payment',async()=>{
 const d=deps({finish:vi.fn(async()=>{throw new Error('Save failed')}),refund:vi.fn(async()=>{throw new Error('Refund unavailable')})});const r=await runCardPromotion(a,d);expect(r.payment_state).toBe('recovery');expect(r.error).toContain('do not charge again');expect(d.record).toHaveBeenCalledWith('recovery',expect.any(String));
 const retry=deps({intent:vi.fn(async()=>({id:'pi',status:'succeeded'}))});expect((await runCardPromotion({...a,state:'recovery'},retry,true)).payment_state).toBe('refunded');expect(retry.intent).toHaveBeenCalledWith(false);expect(retry.confirm).not.toHaveBeenCalled();expect(retry.finish).not.toHaveBeenCalled();
});
it('a pending refund is not called completed',async()=>{
 const d=deps({finish:vi.fn(async()=>{throw new Error('Save failed')}),refund:vi.fn(async()=>({id:'r',status:'pending'}))});expect((await runCardPromotion(a,d)).payment_state).toBe('recovery');expect(d.record).not.toHaveBeenCalledWith('refunded',expect.anything(),expect.anything());
});
it('interrupted unconfirmed payments are cancelled, not confirmed by recovery',async()=>{
 const d=deps({intent:vi.fn(async()=>({id:'pi',status:'requires_confirmation'})),retrieve:vi.fn(async()=>({id:'pi',status:'requires_confirmation'}))});expect((await runCardPromotion(a,d,true)).payment_state).toBe('failed');expect(d.confirm).not.toHaveBeenCalled();expect(d.cancel).toHaveBeenCalledWith('pi');
});
it('simultaneous or repeated requests never start a second payment',async()=>{
 const d=deps();expect((await runCardPromotion({...a,acquired:false},d)).payment_state).toBe('checking');expect(d.intent).not.toHaveBeenCalled();expect((await runCardPromotion({...a,state:'completed',booking_id:'b'},d)).booking_id).toBe('b');expect(d.intent).not.toHaveBeenCalled();
});
it('terminal refunded attempts cannot be charged again',async()=>{
 const d=deps();expect((await runCardPromotion({...a,state:'refunded',error:'Refunded'},d)).success).toBe(false);expect(d.intent).not.toHaveBeenCalled();
});
it.each(['No card on file','Card declined'])('a new reserved attempt can succeed after %s without reusing the old payment',async message=>{
 const failed=deps({intent:vi.fn(async()=>{throw new Error(message)}),recovering:vi.fn(async()=>({...a,state:'recovery',payment_intent_id:null}))});
 expect((await runCardPromotion(a,failed)).payment_state).toBe('failed');expect(failed.confirm).not.toHaveBeenCalled();
 const old=deps();expect((await runCardPromotion({...a,state:'failed'},old)).success).toBe(false);expect(old.intent).not.toHaveBeenCalled();
 const next=deps({intent:vi.fn(async()=>({id:'pi_new',status:'requires_confirmation'})),confirm:vi.fn(async()=>({id:'pi_new',status:'succeeded'}))});
 expect((await runCardPromotion({...a,id:'new_attempt',payment_intent_id:null},next)).success).toBe(true);
 expect(next.confirm).toHaveBeenCalledWith('pi_new');expect(next.finish).toHaveBeenCalledWith('pi_new');expect(next.refund).not.toHaveBeenCalled();
});
it('a payment still processing remains recovery-needed if it cannot be cancelled',async()=>{
 const d=deps({intent:vi.fn(async()=>({id:'pi',status:'processing'})),retrieve:vi.fn(async()=>({id:'pi',status:'processing'})),cancel:vi.fn(async()=>{throw new Error('Processing')})});expect((await runCardPromotion(a,d,true)).payment_state).toBe('recovery');expect(d.refund).not.toHaveBeenCalled();
});
