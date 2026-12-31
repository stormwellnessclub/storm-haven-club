import {describe,it,expect} from 'vitest';
import {spaBookingCollection,spaCancellationExempt,spaCancellationWindow,spaFeeRefund} from '../../supabase/functions/_shared/spaCancellationPolicy';
import {spaChangeChoices} from './spaChangeRequests';
import {getSpaPaymentState,spaBalanceDue,spaCheckoutSettlement} from './spaPaymentState';
describe('owner spa cancellation policy',()=>{
 it.each([[25,'free'],[24,'free'],[23.99,'fee'],[8,'fee'],[7.99,'reschedule_only'],[2.01,'reschedule_only'],[2,'locked'],[0,'locked']])('%s hours uses %s', (h,w)=>expect(spaCancellationWindow(Number(h)*3600000,0)).toBe(w));
 it('only lets clients reschedule inside eight hours and neither action inside two',()=>{
  const a={appointment_date:'2027-01-02',appointment_time:'10:00:00',service_name:'Massage'};
  expect(spaChangeChoices(a,Date.parse('2027-01-02T09:00:00Z'))).toEqual(['reschedule']);
  expect(spaChangeChoices(a,Date.parse('2027-01-02T13:00:00Z'))).toEqual([]);
  expect(spaChangeChoices(a,Date.parse('2027-01-02T05:00:00Z'))).toEqual(['reschedule','cancel_with_fee']);
 });
 it('holds exactly $50 or takes full payment; coverage never charges twice',()=>{
  expect(spaBookingCollection(19500,'deposit',false)).toEqual({amountCents:5000,depositCents:5000,remainingCents:14500});
  expect(spaBookingCollection(19500,'full',false)).toEqual({amountCents:19500,depositCents:0,remainingCents:0});
  expect(spaBookingCollection(0,'deposit',false).amountCents).toBe(0);
  expect(spaBookingCollection(2000,'deposit',false).amountCents).toBe(2000);
 });
 it('keeps $50 once and refunds only excess less processing fees',()=>{
  expect(spaFeeRefund(19500)).toEqual({cancellationFeeCents:5000,processingFeeCents:596,refundCents:13904});
  expect(spaFeeRefund(5000)).toEqual({cancellationFeeCents:5000,processingFeeCents:0,refundCents:0});
  expect(spaFeeRefund(0).refundCents).toBe(0);
 });
 it('subtracts a collected hold once from treatment checkout',()=>{
  const a={service_price:195,payment_method:'card',payment_intent_id:'pi_hold',deposit_payment_intent_id:'pi_hold',deposit_cents:5000,amount_paid:50};
  expect(getSpaPaymentState(a).label).toBe('$50.00 hold paid · $145.00 remaining');
  expect(spaBalanceDue(195,getSpaPaymentState(a).paid)).toBe(145);
  const done={...a,...spaCheckoutSettlement(a,195,'cash',145),status:'completed'};
  expect(spaBalanceDue(195,getSpaPaymentState(done).paid)).toBe(0);
 });
 it.each(['Red Light Therapy','ZeroBody Cryo','Ice Bed'])('leaves %s unchanged',(name)=>{
  expect(spaCancellationExempt(name)).toBe(true);expect(spaBookingCollection(4000,'deposit',true).depositCents).toBe(0);
 });
 it.each(['Facial','Aella Sculpt','Massage','Seaweed Wrap','Wet Spa'])('applies the new policy to %s',(name)=>expect(spaCancellationExempt(name)).toBe(false));
});
