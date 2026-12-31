import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { spaChangeCanRequestRefund, spaChangeHasNotice, spaChangeIsPending, spaChangeLabels, type SpaChangeChoice } from '@/lib/spaChangeRequests';
import { useCancelSpaAppointment, useSpaLateCancelFees } from '@/hooks/useSpaBooking';
import { formatTime12h } from '@/lib/timeFormat';
import { toast } from 'sonner';

export function SpaChangeRequestDialog({ appointment, onClose, initialChoice }: {appointment:any|null;onClose:()=>void;initialChoice?:SpaChangeChoice}) {
 const [choice,setChoice]=useState<SpaChangeChoice|undefined>();
 const [note,setNote]=useState('');
 const qc=useQueryClient();
 const cancel=useCancelSpaAppointment();
 const {data:lateFees}=useSpaLateCancelFees();
 useEffect(()=>{setChoice(initialChoice);setNote('');},[appointment?.id,initialChoice]);
 const request=useMutation({mutationFn:async()=>{
  const {data,error}=await supabase.rpc('request_spa_appointment_change',{p_appointment_id:appointment.id,p_choice:choice!,p_note:note.trim()||null});
  if(error) throw error;
  if(!(data as any)?.success) throw new Error('Could not save your request.');
 },onSuccess:()=>{
  for(const key of ['spa-appointments','all-appointment-history','admin-spa-appointments','spa-change-requests','spa-booked-slots']) qc.invalidateQueries({queryKey:[key]});
  toast.success(choice==='reschedule'?'Reschedule request saved. Your original appointment stays booked until it is moved.':'Appointment cancelled. Your request is awaiting staff review.');
  onClose();
 }});
 const early=appointment&&spaChangeHasNotice(appointment);
 const pending=appointment&&spaChangeIsPending(appointment);
 const busy=request.isPending||cancel.isPending;
 const fee=lateFees?.get(String(appointment?.service_id));
 return <Dialog open={!!appointment} onOpenChange={o=>{if(!o&&!busy)onClose();}}><DialogContent>
  <DialogHeader><DialogTitle>{early?'Change spa appointment':'Cancel spa appointment'}</DialogTitle><DialogDescription>{appointment?.service_name} · {appointment?.appointment_date} at {appointment&&formatTime12h(appointment.appointment_time)}</DialogDescription></DialogHeader>
  {pending?<p>Awaiting staff review: {spaChangeLabels[appointment.client_change_choice as SpaChangeChoice]}. {appointment.client_change_choice==='reschedule'&&'Your original appointment remains booked.'}</p>:early?<>
   <RadioGroup value={choice||''} onValueChange={v=>setChoice(v as SpaChangeChoice)} aria-label="Requested outcome">
    {(Object.keys(spaChangeLabels) as SpaChangeChoice[]).map(c=><label key={c} className="flex items-center gap-3 py-2"><RadioGroupItem value={c} disabled={busy||(c==='refund'&&!spaChangeCanRequestRefund(appointment))}/>{spaChangeLabels[c]}</label>)}
   </RadioGroup>
   {!spaChangeCanRequestRefund(appointment)&&<p className="text-sm text-muted-foreground">No card payment is recorded to refund. Staff will review any voucher, gift card, package or other coverage.</p>}
   <p className="text-sm text-muted-foreground">{choice==='reschedule'?'Your original appointment stays booked until staff confirms another time.':'Refunds and spa credit require staff review; nothing is issued automatically.'}</p>
   <label className="text-sm">{choice==='reschedule'?'Preferred date and time / note (optional)':'Note (optional)'}<Textarea aria-label="Request note" value={note} onChange={e=>setNote(e.target.value)} maxLength={1000} disabled={busy}/></label>
  </>:<p className="text-sm">{fee?`This is less than 24 hours away. A late cancellation charge of $${(fee/100).toFixed(2)} (plus card fee) will be charged to your card on file.${appointment?.client_package_id?' The treatment goes back to your series.':''}`:'This is within the 24-hour cancellation window. The full treatment charge applies; cancelling may forfeit your credit.'}</p>}
  {(request.error||cancel.error)&&<p role="alert" className="text-destructive">{(request.error||cancel.error)?.message}</p>}
  <DialogFooter><Button variant="outline" onClick={onClose} disabled={busy}>Keep appointment</Button>{!pending&&<Button disabled={busy||(early&&!choice)} onClick={()=>early?request.mutate():cancel.mutate({appointmentId:appointment.id},{onSuccess:onClose})}>{busy?'Saving…':early?'Submit request':'Confirm cancellation'}</Button>}</DialogFooter>
 </DialogContent></Dialog>;
}
