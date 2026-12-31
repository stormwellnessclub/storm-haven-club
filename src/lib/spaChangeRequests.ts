import { fromZonedTime } from 'date-fns-tz';
import { getSpaPaymentState } from './spaPaymentState';
export type SpaChangeChoice = 'refund' | 'reschedule' | 'credit' | 'cancel_with_fee';
import { spaCancellationExempt, spaCancellationWindow } from '../../supabase/functions/_shared/spaCancellationPolicy';
export { SPA_CANCELLATION_NOTICE, SPA_HOLD_NOTICE, SPA_FULL_PAYMENT_NOTICE, spaCancellationExempt, spaBookingCollection } from '../../supabase/functions/_shared/spaCancellationPolicy';
export function spaChangeWindow(a:any, now=Date.now()) { return spaCancellationWindow(fromZonedTime(`${a.appointment_date}T${a.appointment_time}`, 'America/Detroit').getTime(), now); }
export function spaChangeChoices(a:any, now=Date.now()): SpaChangeChoice[] {
 const w=spaChangeWindow(a,now);
 if(spaCancellationExempt(a.service_name)) return w==='free'?['refund','reschedule','credit']:[];
 return w==='free'?['refund','reschedule','credit']:w==='fee'?['reschedule','cancel_with_fee']:w==='reschedule_only'?['reschedule']:[];
}
export const spaChangeLabels: Record<SpaChangeChoice,string> = {
 cancel_with_fee: 'Cancel with $50 fee; refund the balance minus processing fees',
 refund: 'Refund minus payment processing fees', reschedule: 'Reschedule the appointment', credit: 'Leave it as spa credit',
};
export function spaChangeHasNotice(a: {appointment_date:string;appointment_time:string}, now=Date.now()) {
 return fromZonedTime(`${a.appointment_date}T${a.appointment_time}`, 'America/Detroit').getTime()-now >= 24*3600*1000;
}
export function spaChangeCanRequestRefund(a:any) {
 return !!a.payment_intent_id && getSpaPaymentState(a).paid>0;
}
export function spaChangeIsPending(a:any) { return !!a.client_change_choice && !a.client_change_resolved_at; }
export function spaSettlementDone(s:any) { return s?.status === 'done'; }
