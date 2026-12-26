import { Link } from 'react-router-dom';
import { useOperations } from '@/hooks/useOperations';
import { detroitDate, operationTime, operationsProgress, operationsRoundStatus } from '@/lib/operations';
import { ClipboardCheck, ExternalLink, AlertCircle } from 'lucide-react';
export function OperationsSummary(){
 const date=detroitDate(); const opening=useOperations(date,'opening');const closing=useOperations(date,'closing');
 const data=[opening.data,closing.data].filter(Boolean);const active=data.find(d=>d.shift && Date.parse(d.shift.ends_at)>=opening.serverNow)||data.find(d=>d.shift);
 const rounds=active?.rounds.filter(r=>r.kind==='round')||[]; const next=rounds.find(r=>!r.completed_at);const progress=operationsProgress(active?.tasks||[]);const overdue=rounds.filter(r=>operationsRoundStatus(r,active.tasks.filter(t=>t.round_id===r.id),opening.serverNow)==='Overdue').length;
 const missingHours=['opening','closing'].filter(kind=>{
  const timetable=data.flatMap(d=>d.timetables).find(t=>t.shift_kind===kind);
  return timetable && (!timetable.start_time || !timetable.end_time);
 });
 const canManage=data.some(d=>d.can_manage);
 return <section aria-label="Daily operations task list" className="operations-surface mx-4 mt-4 overflow-hidden rounded-lg border-2 border-ops-brown bg-ops-paper text-ops-ink shadow-sm">
  <Link to="/frontdesk/operations" target="_blank" rel="noopener noreferrer" className="block p-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ops-brown">
   <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
    <div className="flex min-w-0 flex-1 items-start gap-3"><ClipboardCheck aria-hidden="true" className="mt-1 h-7 w-7 shrink-0 text-ops-brown"/><div><h2 className="text-xl font-semibold">Duties & Operations</h2><p className="mt-1 text-sm">Opening and closing checklists, facility rounds and handoff</p></div></div>
    <span className="flex shrink-0 items-center gap-2 rounded-md bg-ops-brown px-4 py-3 text-sm font-semibold text-ops-paper">Open task list<ExternalLink aria-hidden="true" className="h-4 w-4"/></span>
   </div>
   <p className="mt-3 text-xs text-muted-foreground">Opens in a separate tab · Reception stays open</p>
   {opening.isError||closing.isError?<p className="mt-3 text-sm">Could not load operations. Open Duties & Operations to retry.</p>:active?.shift?<p className="mt-3 text-sm">{`${next?.label||'Rounds completed'} · Next due ${next?operationTime(next.due_at):'—'} · ${overdue} overdue rounds · ${progress.total-progress.completed} outstanding tasks · ${progress.percentage}% complete · ${progress.issues} issues`}</p>:null}
  </Link>
  {missingHours.length>0&&<div className="flex flex-wrap items-start gap-3 border-t border-ops-line bg-ops-tint px-5 py-3 text-sm"><AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-ops-warning"/><div className="min-w-0 flex-1"><p>{missingHours.length===2?'Opening and closing hours are':`${missingHours[0]==='opening'?'Opening':'Closing'} hours are`} not set. Management must save the timetable before staff can start those checklists.</p>{canManage&&<Link to="/admin/operations?manage=timetable#operations-management" target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-2 font-semibold underline underline-offset-4">Set checklist hours<ExternalLink aria-hidden="true" className="h-3 w-3"/><span className="sr-only"> (opens in a separate tab)</span></Link>}</div></div>}
 </section>;
}
