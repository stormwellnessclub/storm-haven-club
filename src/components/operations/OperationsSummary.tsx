import { Link } from 'react-router-dom';
import { useOperations } from '@/hooks/useOperations';
import { detroitDate, operationTime, operationsProgress, operationsRoundStatus } from '@/lib/operations';
import { ClipboardCheck, ArrowRight } from 'lucide-react';
export function OperationsSummary(){
 const date=detroitDate(); const opening=useOperations(date,'opening');const closing=useOperations(date,'closing');
 const data=[opening.data,closing.data].filter(Boolean);const active=data.find(d=>d.shift && Date.parse(d.shift.ends_at)>=opening.serverNow)||data.find(d=>d.shift);
 const rounds=active?.rounds.filter(r=>r.kind==='round')||[]; const next=rounds.find(r=>!r.completed_at);const progress=operationsProgress(active?.tasks||[]);const overdue=rounds.filter(r=>operationsRoundStatus(r,active.tasks.filter(t=>t.round_id===r.id),opening.serverNow)==='Overdue').length;
 return <Link to="/frontdesk/operations" className="block mx-4 mt-4 rounded-lg border border-ops-line bg-ops-paper p-4 text-ops-ink"><div className="flex items-center gap-2 font-semibold"><ClipboardCheck className="h-5 w-5"/>Daily Operations<ArrowRight className="ml-auto h-4 w-4"/></div>{opening.isError||closing.isError?<p className="text-sm mt-2">Could not load operations. Open Duties & Operations to retry.</p>:<p className="text-sm mt-2">{active?.shift ? `${next?.label||'Rounds completed'} · Next due ${next?operationTime(next.due_at):'—'} · ${overdue} overdue rounds · ${progress.total-progress.completed} outstanding tasks · ${progress.percentage}% complete · ${progress.issues} issues`:'Opening and closing checklists, facility rounds and handoff'}</p>}</Link>;
}
