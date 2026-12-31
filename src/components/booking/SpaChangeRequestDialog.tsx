import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { spaChangeCanRequestRefund, spaChangeWindow, spaChangeChoices, spaChangeIsPending, spaChangeLabels, spaCancellationExempt, SPA_CANCELLATION_NOTICE, type SpaChangeChoice } from '@/lib/spaChangeRequests';
import { useCancelSpaAppointment } from '@/hooks/useSpaBooking';
import { formatTime12h } from '@/lib/timeFormat';
import { toast } from 'sonner';

export function SpaChangeRequestDialog({ appointment, onClose, initialChoice }: {appointment:any|null;onClose:()=>void;initialChoice?:SpaChangeChoice}) {
 const [choice,setChoice]=useState<SpaChangeChoice|undefined>();
 const [note,setNote]=useState('');
 const qc=useQueryClient();
 const cancel=useCancelSpaAppointment();
 const choices=appointment?spaChangeChoices(appointment):[];
 useEffect(()=>{setChoice(initialChoice);setNote('');},[appointment?.id,initialChoice]);
 const request=useMutation({mutationFn:async()=>{
  if(!choices.includes(choice!))throw new Error('Choose an available option.');
  const {data,error}=await supabase.rpc('request_spa_appointment_change',{p_appointment_id:appointment.id,p_choice:choice!,p_note:note.trim()||null});
  if(error) throw error;
  if(!(data as any)?.success) throw new Error('Could not save your request.');
 },onSuccess:()=>{
  for(const key of ['spa-appointments','all-appointment-history','admin-spa-appointments','spa-change-requests','spa-booked-slots']) qc.invalidateQueries({queryKey:[key]});
  toast.success(choice==='reschedule'?'Reschedule request saved. Your original appointment stays booked until it is moved.':'Appointment cancelled. Your request is awaiting staff review.');
  onClose();
 }});
 const pending=appointment&&spaChangeIsPending(appointment);
 const exempt=spaCancellationExempt(appointment?.service_name);
 const legacy=exempt&&appointment&&spaChangeWindow(appointment)!=='free';
 const busy=request.isPending||cancel.isPending;
 return <Dialog open={!!appointment} onOpenChange={o=>{if(!o&&!busy)onClose();}}><DialogContent>
  <DialogHeader><DialogTitle>{legacy?'Cancel spa appointment':'Change spa appointment'}</DialogTitle><DialogDescription>{appointment?.service_name} · {appointment?.appointment_date} at {appointment&&formatTime12h(appointment.appointment_time)}</DialogDescription></DialogHeader>
  {!exempt&&<p className="text-sm text-muted-foreground">{SPA_CANCELLATION_NOTICE}</p>}
  {pending?<p>Awaiting staff review: {spaChangeLabels[appointment.client_change_choice as SpaChangeChoice]}. {appointment.client_change_choice==='reschedule'&&'Your original appointment remains booked.'}</p>:choices.length>0?<>
   <RadioGroup value={choices.includes(choice!)?choice:''} onValueChange={v=>setChoice(v as SpaChangeChoice)} aria-label="Requested outcome">
    {choices.map(c=><label key={c} className="flex items-center gap-3 py-2"><RadioGroupItem value={c} disabled={busy||(c==='refund'&&!spaChangeCanRequestRefund(appointment))}/>{spaChangeLabels[c]}</label>)}
   </RadioGroup>
   {choices.includes('refund')&&!spaChangeCanRequestRefund(appointment)&&<p className="text-sm text-muted-foreground">No card payment is recorded to refund. Staff will review any voucher, gift card, package or other coverage.</p>}
   <p className="text-sm text-muted-foreground">{choice==='reschedule'?'Your original appointment stays booked until staff confirms another time.':'Refunds and spa credit require staff review; nothing is issued automatically.'}</p>
   <label className="text-sm">{choice==='reschedule'?'Preferred date and time / note (optional)':'Note (optional)'}<Textarea aria-label="Request note" value={note} onChange={e=>setNote(e.target.value)} maxLength={1000} disabled={busy}/></label>
  </>:legacy?<p className="text-sm">This is within the 24-hour cancellation window. The full treatment charge applies; cancelling may forfeit your credit.</p>:<p role="status">Within 2 hours, online cancellation and rescheduling are closed. The $50 fee is forfeited if you do not arrive.</p>}
  {(request.error||cancel.error)&&<p role="alert" className="text-destructive">{(request.error||cancel.error)?.message}</p>}
  <DialogFooter><Button variant="outline" onClick={onClose} disabled={busy}>Keep appointment</Button>{!pending&&(choices.length>0||legacy)&&<Button disabled={busy||(!legacy&&!choices.includes(choice!))} onClick={()=>legacy?cancel.mutate({appointmentId:appointment.id},{onSuccess:onClose}):request.mutate()}>{busy?'Saving…':legacy?'Confirm cancellation':'Submit request'}</Button>}</DialogFooter>
 </DialogContent></Dialog>;
}
