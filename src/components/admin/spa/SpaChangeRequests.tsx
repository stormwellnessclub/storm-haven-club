import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { spaChangeLabels, type SpaChangeChoice } from '@/lib/spaChangeRequests';
import { formatTime12h } from '@/lib/timeFormat';
import { SpaPolicyChargesList } from './SpaPolicyChargesList';
import { SpaCancelSettlementPanel } from './SpaCancelSettlementPanel';
import { SpaAppointmentEditModal } from './SpaAppointmentEditModal';
import { getSpaPaymentState } from '@/lib/spaPaymentState';
import { toast } from 'sonner';

/** Shared by Admin, Front Desk and the therapist schedule; no date filter hides older pending requests. */
export function SpaChangeRequests() {
 const [page,setPage]=useState(0);
 const [edit,setEdit]=useState<any>(null);
 const qc=useQueryClient();
 const {data, error,isLoading}=useQuery({queryKey:['spa-change-requests',page],queryFn:async()=>{
  const {data,error,count}=await supabase.from('spa_appointments').select('*',{count:'exact'}).not('client_change_choice','is',null).is('client_change_resolved_at',null).order('client_change_requested_at').order('id').range(page*25,page*25+24);
  if(error)throw error;
  if(count===null)throw new Error('Request count could not be read. Please try again.');
  const ids=Array.from(new Set((data||[]).map(a=>a.user_id).filter(Boolean)));
  const profiles=ids.length?await supabase.from('profiles').select('user_id,first_name,last_name,email').in('user_id',ids):{data:[],error:null};
  if(profiles.error)throw profiles.error;
  return {rows:(data||[]).map(a=>{const p=profiles.data?.find(p=>p.user_id===a.user_id);return {...a,customer:{first_name:p?.first_name||a.guest_name||'',last_name:p?.last_name||'',email:p?.email||a.guest_email||'',type:p?'non_member':'guest'}};}),count:count||0};
 }});
 const complete=useMutation({mutationFn:async(id:string)=>{const {error}=await supabase.rpc('staff_complete_spa_change_request',{p_appointment_id:id});if(error)throw error;},onSuccess:()=>{qc.invalidateQueries({queryKey:['spa-change-requests']});toast.success('Request handled.');}});
 if(!isLoading&&!error&&!data?.count)return null;
 return <Card><CardHeader><CardTitle>Spa change requests{data?` (${data.count})`:''}</CardTitle></CardHeader><CardContent className="space-y-4">
  {isLoading&&<p>Loading requests…</p>}{error&&<p role="alert" className="text-destructive">Could not load requests: {error.message}</p>}
  {data?.rows.map(a=><div key={a.id} className="border rounded-md p-3 space-y-2">
   <p className="font-medium">{`${a.customer.first_name} ${a.customer.last_name}`.trim()||a.customer.email||'Name unavailable'}</p>
   <p className="text-sm">{a.service_name} · {a.appointment_date} at {formatTime12h(a.appointment_time)}</p>
   <p className="text-sm">Requested: <strong>{spaChangeLabels[a.client_change_choice as SpaChangeChoice]}</strong> · Awaiting staff review</p>
   <p className="text-sm text-muted-foreground">{getSpaPaymentState(a).label}{a.client_package_id?' · Package session':''}</p>
   {a.client_change_note&&<p className="text-sm whitespace-pre-wrap">Client note: {a.client_change_note}</p>}
   {a.client_change_choice==='reschedule'?<><p className="text-sm text-muted-foreground">The original appointment remains booked. Move this appointment; do not cancel and rebook.</p><Button variant="outline" onClick={()=>setEdit(a)}>Move original appointment</Button></>:<>
    <SpaCancelSettlementPanel appointmentId={a.id}/>
    <Button size="sm" variant="outline" disabled={complete.isPending} onClick={()=>complete.mutate(a.id)}>Mark request handled</Button>
   </>}
  </div>)}
  {complete.error&&<p role="alert" className="text-destructive">{complete.error.message}</p>}
  {!!data&&data.count>25&&<div className="flex gap-2"><Button variant="outline" disabled={!page} onClick={()=>setPage(p=>p-1)}>Previous requests</Button><Button variant="outline" disabled={(page+1)*25>=data.count} onClick={()=>setPage(p=>p+1)}>Next requests</Button></div>}
  {data?.rows.some(a=>a.client_change_choice==='cancel_with_fee')&&<SpaPolicyChargesList/>}
  <SpaAppointmentEditModal appointment={edit} open={!!edit} onOpenChange={o=>{if(!o)setEdit(null);}}/>
 </CardContent></Card>;
}
