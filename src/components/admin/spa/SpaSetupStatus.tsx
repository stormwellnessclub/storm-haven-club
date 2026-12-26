import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { StaffSpaSetup, useLinkSpaAccount, useStaffSpaSetup } from '@/hooks/useStaffSpaSetup';
export function SpaSetupStatus({status,error}:{status?:StaffSpaSetup;error?:boolean}) {
 const link=useLinkSpaAccount();
 if(!status) return <span className="text-xs text-muted-foreground">{error?'Set-up status unavailable':'Checking set-up…'}</span>;
 return <div className="flex flex-wrap gap-1 text-xs" onClick={e=>e.stopPropagation()}>
  <Badge variant={status.needs_card?'destructive':'secondary'}>{status.card_last4 ? `${status.card_brand || 'Card'} •••• ${status.card_last4}` : status.needs_card ? 'No card on file' : 'Card / payment requirement complete'}</Badge>
  <Badge variant={status.needs_waiver?'outline':'secondary'}>{status.needs_waiver?'Waiver needed':'Waiver signed'}</Badge>
  <Badge variant={status.needs_intake?'outline':'secondary'}>{status.needs_intake?'Intake needed':'Intake complete'}</Badge>
  {!status.has_account && <Badge variant="outline">Account not linked</Badge>}
  {status.candidates.map(c=><div key={c.user_id} className="w-full rounded border p-2 space-y-1">
   <p>Possible account: {c.name} — {c.email}{c.card_last4 ? ` — ${c.card_brand || 'Card'} •••• ${c.card_last4}` : ''}</p>
   <Button type="button" size="sm" variant="outline" disabled={link.isPending} onClick={()=>link.mutate({appointmentId:status.appointment_id,userId:c.user_id})}>Link to this account</Button>
  </div>)}
  {link.isError && <p role="alert" className="text-destructive w-full">{link.error.message}</p>}
 </div>;
}
export function SpaAppointmentSetupStatus({appointmentId}:{appointmentId:string}) {
 const {data,isError}=useStaffSpaSetup([appointmentId]);
 return <SpaSetupStatus status={data?.[appointmentId]} error={isError}/>;
}
