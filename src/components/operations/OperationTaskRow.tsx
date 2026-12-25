import { useState } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { operationTime, type OperationTask, type StaffInitials } from '@/lib/operations';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { operationsRpc } from '@/hooks/useOperations';
import { toast } from 'sonner';
import { AlertCircle, Check, History } from 'lucide-react';
export function OperationTaskRow({task,roster,management,onHistory,overdue=false}:{task:OperationTask;roster:StaffInitials[];management:boolean;onHistory:(id:string)=>void;overdue?:boolean}) {
 const client=useQueryClient(); const [initials,setInitials]=useState('');const [staff,setStaff]=useState('');const [issue,setIssue]=useState(false);const [note,setNote]=useState('');const [inspection,setInspection]=useState(false);
 const mutation=useMutation({mutationFn:({name,args}:{name:string;args:Record<string,unknown>})=>operationsRpc(name,args),onSuccess:()=>{client.invalidateQueries({queryKey:['operations']});setIssue(false);setInspection(false);setNote('');setInitials('');setStaff('');},onError:(e:Error)=>{toast.error(e.message);client.invalidateQueries({queryKey:['operations']});}});
 const record=(status:string)=>mutation.mutate({name:'operations_record_task',args:{p_task:task.id,p_version:task.version,p_status:status,p_initials:initials,p_staff:staff||null,p_note:note||null}});
 const inspect=(outcome:string)=>mutation.mutate({name:'operations_inspect_task',args:{p_task:task.id,p_version:task.version,p_outcome:outcome,p_note:note}});
 return <div className="border-b last:border-b-0" data-testid={`task-${task.id}`}>
  <div className="grid grid-cols-[28px_1fr] md:grid-cols-[28px_minmax(0,1fr)_160px_90px_120px] gap-3 items-center px-3 py-3">
   <Checkbox aria-label={`Complete ${task.label}`} className="h-6 w-6 data-[state=checked]:bg-ops-success data-[state=checked]:border-ops-success" checked={task.status==='completed'} disabled={mutation.isPending} onCheckedChange={v=>record(v?'completed':'pending')} />
   <div><span className="text-sm font-medium">{task.label}</span>{overdue&&task.status!=="completed"&&<span className="ml-2 text-xs text-ops-danger">Overdue</span>}{task.issue_note && <p className="text-xs text-ops-warning mt-1 flex gap-1"><AlertCircle className="h-3.5 w-3.5 shrink-0"/>{task.issue_note}</p>}{task.initials && <p className="text-xs text-muted-foreground mt-1">{task.initials}{task.staff_name ? ` · ${task.staff_name}`:''} · {task.status==='completed'?'Completed':task.status==='needs_attention'?'Needs Attention':'Pending'}</p>}</div>
   <div className="col-start-2 md:col-start-auto flex gap-1 flex-col">
    <Input value={initials} onChange={e=>{setInitials(e.target.value.toUpperCase());setStaff('');}} aria-label={`Initials for ${task.label}`} placeholder="Your initials" maxLength={8} className="h-8 text-xs bg-ops-card"/>
    <Select value={staff||'manual'} onValueChange={id=>{setStaff(id==='manual'?'':id);if(id!=='manual')setInitials(roster.find(r=>r.user_id===id)?.initials||'');}}><SelectTrigger className="h-7 text-[10px]" aria-label={`Select staff for ${task.label}`}><SelectValue placeholder="Select staff"/></SelectTrigger><SelectContent><SelectItem value="manual">Enter initials only</SelectItem>{roster.filter(r=>r.name).map(r=><SelectItem key={r.user_id} value={r.user_id}>{r.initials} · {r.name}</SelectItem>)}</SelectContent></Select>
   </div>
   <span className="col-start-2 md:col-start-auto text-xs text-muted-foreground">{operationTime(task.completed_at)}</span>
   <div className="col-start-2 md:col-start-auto flex flex-wrap gap-1"><Button variant="outline" size="sm" className="h-8 text-xs" onClick={()=>{setIssue(!issue);setInspection(false);}}>Issue</Button>{management && <><Button variant="ghost" size="icon" aria-label={`History for ${task.label}`} className="h-8 w-8" onClick={()=>onHistory(task.id)}><History className="h-4 w-4"/></Button>{task.status==='completed' && <Button variant="outline" size="sm" className="text-xs h-8" onClick={()=>{setInspection(!inspection);setIssue(false);}}>Inspect</Button>}</>}</div>
  </div>
  {(issue||inspection) && <div className="px-4 pb-4 space-y-2"><Textarea value={note} onChange={e=>setNote(e.target.value)} aria-label={`${inspection?'Inspection':'Issue'} explanation for ${task.label}`} placeholder={inspection?'What did you find?':'What needs attention?'} className="min-h-16 bg-ops-card"/>{inspection ? <div className="flex gap-2"><Button size="sm" disabled={!note.trim()||mutation.isPending} onClick={()=>inspect('passed')}><Check className="h-4 w-4 mr-1"/>Meets standard</Button><Button variant="outline" size="sm" disabled={!note.trim()||mutation.isPending} onClick={()=>inspect('redo')}>Request redo</Button></div> : <Button size="sm" disabled={!note.trim()||!initials.trim()||mutation.isPending} onClick={()=>record('needs_attention')}>Save Needs Attention</Button>}</div>}
 </div>;
}
