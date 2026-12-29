export const OPERATIONS_DEPARTMENTS = ['Front Desk & Lobby', 'Gym & Studios', 'Wet Spa & Locker Rooms', 'Storm Café & Kitchen', 'Laundry & Towels', 'Spa Aella & Therapists'] as const;
export type Outcome = 'pending' | 'completed' | 'needs_attention';
export interface OperationTemplate { id: string; department: string; area: string; label: string; frequency: string; active: boolean; sort_order: number }
export interface OperationTask extends OperationTemplate { round_id: string; template_id: string; status: Outcome; initials: string | null; staff_user_id: string | null; staff_name: string | null; completed_at: string | null; issue_note: string | null; version: number }
export interface OperationRound { id: string; shift_id: string; kind: string; round_number: number; label: string; due_at: string; has_deadline?: boolean; started_at: string | null; completed_at: string | null; appointment_id: string | null }
export interface OperationShift { id: string; operation_date: string; shift_kind: string; starts_at: string; ends_at: string; timing_configured?: boolean }
export interface Timetable { shift_kind: string; start_time: string | null; end_time: string | null; round_times: string[] | null }
export interface StaffInitials { user_id: string; name: string; initials: string }
export interface HandoffTask extends OperationTask { operation_date: string; shift_kind: string; round_label: string; round_kind: string; due_at: string }
export interface OperationsDay { now: string; can_manage: boolean; shift: OperationShift | null; rounds: OperationRound[]; tasks: OperationTask[]; templates: OperationTemplate[]; timetables: Timetable[]; roster: StaffInitials[]; handoff: HandoffTask[]; handoff_count: number }
export function operationsProgress(tasks: Pick<OperationTask,'status'>[]) {
 const completed = tasks.filter(t => t.status === 'completed').length;
 return { total: tasks.length, completed, pending: tasks.filter(t=>t.status==='pending').length, issues: tasks.filter(t=>t.status==='needs_attention').length, percentage: tasks.length ? Math.round(completed / tasks.length * 100) : 0 };
}
export const operationsRoundOverdue = (round: Pick<OperationRound,'due_at'|'has_deadline'>, now:number) => round.has_deadline !== false && now > Date.parse(round.due_at);
export const operationDeadline = (round: Pick<OperationRound,'due_at'|'has_deadline'>) => round.has_deadline === false ? 'No fixed deadline' : `Due ${operationTime(round.due_at)}`;
export const shouldInitializeOperations = (day:OperationsDay,date:string,initializeToday:boolean) => initializeToday && !day.shift && date === detroitDate(new Date(day.now));
export function operationsRoundStatus(round: OperationRound, tasks: Pick<OperationTask,'status'>[], now: number) {
 if (!tasks.length) return 'Not configured';
 if (tasks.length && tasks.every(t=>t.status==='completed')) return 'Completed';
 if (operationsRoundOverdue(round,now)) return 'Overdue';
 if (tasks.some(t=>t.status==='needs_attention')) return 'Needs Attention';
 return round.started_at ? 'In progress' : 'Upcoming';
}
export const detroitDate = (date=new Date()) => new Intl.DateTimeFormat('en-CA',{timeZone:'America/Detroit',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
export const operationTime = (value:string | null) => value ? new Intl.DateTimeFormat('en-US',{timeZone:'America/Detroit',hour:'numeric',minute:'2-digit'}).format(new Date(value)) : 'Pending';
export const operationStamp = (value:string) => new Intl.DateTimeFormat('en-US',{timeZone:'America/Detroit',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date(value));
export function suggestedRoundTimes(start:string,end:string) {
 const mins=(x:string)=>Number(x.slice(0,2))*60+Number(x.slice(3,5)); const a=mins(start),b=mins(end);
 if(!Number.isFinite(a)||!Number.isFinite(b)||b<=a) return ['', '', '', '', ''];
 return Array.from({length:5},(_,i)=>{const m=Math.round(a+(b-a)*(i+1)/5);return `${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;});
}
