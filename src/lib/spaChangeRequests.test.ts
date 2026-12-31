import { describe,it,expect } from 'vitest';
import { spaChangeHasNotice,spaChangeCanRequestRefund,spaChangeIsPending,spaSettlementDone } from './spaChangeRequests';
describe('spa change requests',()=>{
 it('uses more than 24 hours in Detroit, not the device timezone',()=>{
 const a={appointment_date:'2027-01-02',appointment_time:'10:00:00'};
 expect(spaChangeHasNotice(a,Date.parse('2027-01-01T14:59:59Z'))).toBe(true);
 expect(spaChangeHasNotice(a,Date.parse('2027-01-01T15:00:00Z'))).toBe(false);
 expect(spaChangeHasNotice(a,Date.parse('2027-01-01T15:00:01Z'))).toBe(false);
 });
 it('uses the correct summer Detroit offset',()=>expect(spaChangeHasNotice({appointment_date:'2027-06-02',appointment_time:'10:00:00'},Date.parse('2027-06-01T13:59:59Z'))).toBe(true));
 it('offers card refunds only for recorded money, not gift value or an unpaid card on file',()=>{
 expect(spaChangeCanRequestRefund({payment_method:'card',amount_paid:195,payment_intent_id:'pi_paid'})).toBe(true);
 expect(spaChangeCanRequestRefund({payment_method:'card',amount_paid:195})).toBe(false);
 expect(spaChangeCanRequestRefund({payment_method:'credit',amount_paid:195,payment_intent_id:'pi_setup',covered_checkout:{service_amount:195}})).toBe(false);
 expect(spaChangeCanRequestRefund({payment_method:'gift_card',amount_paid:0})).toBe(false);
 expect(spaChangeCanRequestRefund({payment_method:'spa_package',amount_paid:0,client_package_id:'series'})).toBe(false);
 });
 it('never equates a processing decision or saved preference with completed money handling',()=>{
 expect(spaChangeIsPending({client_change_choice:'credit',client_change_resolved_at:null})).toBe(true);
 expect(spaSettlementDone({status:'processing'})).toBe(false);
 expect(spaSettlementDone({status:'done'})).toBe(true);
 expect(spaChangeIsPending({client_change_choice:'credit',client_change_resolved_at:'2027-01-01'})).toBe(false);
 });
});
