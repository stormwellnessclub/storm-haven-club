import { fromZonedTime } from 'date-fns-tz';
import { getSpaPaymentState } from './spaPaymentState';
export type SpaChangeChoice = 'refund' | 'reschedule' | 'credit';
export const spaChangeLabels: Record<SpaChangeChoice,string> = {
 refund: 'Refund minus payment processing fees', reschedule: 'Reschedule the appointment', credit: 'Leave it as spa credit',
};
export function spaChangeHasNotice(a: {appointment_date:string;appointment_time:string}, now=Date.now()) {
 return fromZonedTime(`${a.appointment_date}T${a.appointment_time}`, 'America/Detroit').getTime()-now > 24*3600*1000;
}
export function spaChangeCanRequestRefund(a:any) {
 return !!a.payment_intent_id && getSpaPaymentState(a).paid>0;
}
export function spaChangeIsPending(a:any) { return !!a.client_change_choice && !a.client_change_resolved_at; }
export function spaSettlementDone(s:any) { return s?.status === 'done'; }
