import { Link } from 'react-router-dom';
import { useOperations } from '@/hooks/useOperations';
import { detroitDate, operationsProgress, operationsRoundStatus, operationDeadline } from '@/lib/operations';
import { ClipboardCheck, ExternalLink } from 'lucide-react';
export function OperationsSummary(){
 const date=detroitDate(); const opening=useOperations(date,'opening');const closing=useOperations(date,'closing');
 const data=[opening.data,closing.data].filter(Boolean);const active=data.find(d=>d.shift && Date.parse(d.shift.ends_at)>=opening.serverNow)||data.find(d=>d.shift);
 const rounds=active?.rounds.filter(r=>r.kind==='round')||[]; const next=rounds.find(r=>!r.completed_at);const progress=operationsProgress(active?.tasks||[]);const overdue=rounds.filter(r=>operationsRoundStatus(r,active.tasks.filter(t=>t.round_id===r.id),opening.serverNow)==='Overdue').length;
 return <section aria-label="Daily operations task list" className="operations-surface mx-4 mt-4 overflow-hidden rounded-lg border-2 border-ops-brown bg-ops-paper text-ops-ink shadow-sm">
  <Link to="/frontdesk/operations" target="_blank" rel="noopener noreferrer" className="block p-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ops-brown">
   <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
    <div className="flex min-w-0 flex-1 items-start gap-3"><ClipboardCheck aria-hidden="true" className="mt-1 h-7 w-7 shrink-0 text-ops-brown"/><div><h2 className="text-xl font-semibold">Duties & Operations</h2><p className="mt-1 text-sm">Opening and closing checklists, facility rounds and handoff</p></div></div>
    <span className="flex shrink-0 items-center gap-2 rounded-md bg-ops-brown px-4 py-3 text-sm font-semibold text-ops-paper">Open task list<ExternalLink aria-hidden="true" className="h-4 w-4"/></span>
   </div>
   <p className="mt-3 text-xs text-muted-foreground">Opens in a separate tab · Reception stays open</p>
   {opening.isError||closing.isError?<p className="mt-3 text-sm">Could not load operations. Open Duties & Operations to retry.</p>:active?.shift?<p className="mt-3 text-sm">{`${next?.label||'Rounds completed'} · ${next?operationDeadline(next):'No outstanding rounds'} · ${overdue} overdue rounds · ${progress.total-progress.completed} outstanding tasks · ${progress.percentage}% complete · ${progress.issues} issues`}</p>:<p className="mt-3 text-sm">Your saved duties are ready. Open the task list to see today’s checklists—no fixed shift hours needed.</p>}
  </Link>

 </section>;
}
